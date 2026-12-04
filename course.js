/* Course data: pet-sitting marketplace sample dataset, Redshift-style helper functions, lessons and exercises.
   Works in the browser (window.COURSE) and in Node (module.exports) for testing. */
(function (root) {
  // ---------- seeded random ----------
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var DAY = 86400000;
  function d2s(ms) { var d = new Date(ms); return d.toISOString().slice(0, 10); }
  function s2d(s) { return Date.parse(s + 'T00:00:00Z'); }
  function pick(r, items) { // items: [[value, weight], ...]
    var tot = 0, i; for (i = 0; i < items.length; i++) tot += items[i][1];
    var x = r() * tot; for (i = 0; i < items.length; i++) { x -= items[i][1]; if (x < 0) return items[i][0]; }
    return items[items.length - 1][0];
  }

  var START = s2d('2025-07-01'), END = s2d('2026-06-30'), EXP = s2d('2026-02-01');

  function generate() {
    var r = rng(20261204);
    var users = [], bookings = [], sends = [], assign = [], spend = [];
    var services = [['dog_walking', 40], ['boarding', 25], ['drop_in', 20], ['house_sitting', 15]];
    var price = { dog_walking: [18, 35], boarding: [90, 320], drop_in: [20, 40], house_sitting: [150, 450] };
    var repeatP = { paid_search: 0.55, paid_social: 0.45, organic: 0.62, referral: 0.70 };
    var bid = 1, sid = 1;
    function addBooking(u, day) {
      var svc = pick(r, services), p = price[svc];
      bookings.push({ booking_id: bid++, user_id: u.user_id, sitter_id: 1000 + Math.floor(r() * 400),
        booking_date: d2s(day), service: svc,
        gross_value: Math.round((p[0] + r() * (p[1] - p[0])) * 100) / 100,
        status: r() < 0.1 ? 'cancelled' : 'completed' });
    }
    // users
    for (var i = 1; i <= 2400; i++) {
      var sd = START + Math.floor(r() * ((s2d('2026-05-31') - START) / DAY + 1)) * DAY;
      users.push({ user_id: i, signup_date: d2s(sd),
        country: pick(r, [['US', 55], ['CA', 15], ['GB', 15], ['ES', 10], [null, 5]]),
        acquisition_channel: pick(r, [['paid_search', 35], ['paid_social', 25], ['organic', 25], ['referral', 15]]),
        platform: pick(r, [['ios', 45], ['android', 30], ['web', 25]]), _sd: sd, _last: null, _next: null });
    }
    // phase 1: booking history up to the experiment start
    users.forEach(function (u) {
      if (r() > 0.72) return; // never books
      var day = u._sd + Math.floor(Math.pow(r(), 2) * 30) * DAY;
      while (day <= END) {
        if (day >= EXP) { u._next = day; return; }
        addBooking(u, day); u._last = day;
        if (r() > repeatP[u.acquisition_channel]) return;
        day += (7 + Math.floor(r() * 80)) * DAY;
      }
    });
    // phase 2: win-back experiment for lapsed customers (last booking 90+ days before Feb 1)
    var ns = 1;
    users.forEach(function (u) {
      if (u._last === null || u._next !== null || EXP - u._last < 90 * DAY) return;
      var variant = r() < 0.8 ? 'treatment' : 'control';
      assign.push({ user_id: u.user_id, experiment: 'winback_series', variant: variant, assigned_date: '2026-02-01' });
      if (variant === 'treatment') {
        ['2026-02-01', '2026-02-08', '2026-02-15'].forEach(function (d, k) {
          var opened = r() < 0.42 - k * 0.06 ? 1 : 0, clicked = opened && r() < 0.22 ? 1 : 0;
          var row = { send_id: ns++, user_id: u.user_id, campaign: 'winback_' + (k + 1), send_date: d, opened: opened, clicked: clicked };
          sends.push(row);
          if (r() < 0.015) sends.push({ send_id: row.send_id, user_id: row.user_id, campaign: row.campaign, send_date: row.send_date, opened: row.opened, clicked: row.clicked }); // duplicate load
        });
      }
      var p = variant === 'treatment' ? 0.16 : 0.10;
      if (r() < p) u._next = EXP + Math.floor(r() * 59) * DAY;
    });
    // newsletter sends to a random 30% of all users
    users.forEach(function (u) {
      if (r() < 0.3) {
        var nd = Math.max(u._sd + DAY, s2d('2026-03-10'));
        if (nd <= END) sends.push({ send_id: ns++, user_id: u.user_id, campaign: 'spring_newsletter', send_date: d2s(nd), opened: r() < 0.3 ? 1 : 0, clicked: r() < 0.05 ? 1 : 0 });
      }
    });
    // phase 3: bookings after Feb 1
    users.forEach(function (u) {
      var day = u._next;
      while (day !== null && day <= END) {
        addBooking(u, day);
        if (r() > repeatP[u.acquisition_channel]) break;
        day += (7 + Math.floor(r() * 80)) * DAY;
      }
    });
    bookings.sort(function (a, b) { return a.booking_date < b.booking_date ? -1 : a.booking_date > b.booking_date ? 1 : a.booking_id - b.booking_id; });
    bookings.forEach(function (b, k) { b.booking_id = 50000 + k + 1; });
    // marketing spend: daily, paid channels x countries
    var cpcBase = { paid_search: 1.9, paid_social: 0.9 };
    var share = { US: 0.55, CA: 0.15, GB: 0.18, ES: 0.12 };
    for (var day = START; day <= END; day += DAY) {
      var wd = new Date(day).getUTCDay(), wkend = (wd === 0 || wd === 6) ? 0.8 : 1;
      ['paid_search', 'paid_social'].forEach(function (ch) {
        ['US', 'CA', 'GB', 'ES'].forEach(function (c) {
          var s = (ch === 'paid_search' ? 520 : 380) * share[c] * wkend * (0.8 + r() * 0.4);
          var clicks = Math.round(s / (cpcBase[ch] * (0.85 + r() * 0.3)));
          spend.push({ spend_date: d2s(day), channel: ch, country: c, spend: Math.round(s * 100) / 100,
            clicks: clicks, impressions: Math.round(clicks / (ch === 'paid_search' ? 0.045 : 0.011) * (0.9 + r() * 0.2)) });
        });
      });
    }
    users.forEach(function (u) { delete u._sd; delete u._last; delete u._next; });
    return { users: users, bookings: bookings, email_sends: sends, experiment_assignments: assign, marketing_spend: spend };
  }

  var SCHEMA = [
    { name: 'users', note: 'One row per customer (pet parent).', cols: [
      ['user_id', 'INT', 'primary key'], ['signup_date', 'DATE', ''], ['country', 'TEXT', 'US, CA, GB, ES — sometimes NULL'],
      ['acquisition_channel', 'TEXT', 'paid_search, paid_social, organic, referral'], ['platform', 'TEXT', 'ios, android, web']] },
    { name: 'bookings', note: 'One row per booking request.', cols: [
      ['booking_id', 'INT', 'primary key'], ['user_id', 'INT', '→ users'], ['sitter_id', 'INT', ''], ['booking_date', 'DATE', ''],
      ['service', 'TEXT', 'dog_walking, boarding, drop_in, house_sitting'], ['gross_value', 'DECIMAL', 'booking value'],
      ['status', 'TEXT', 'completed or cancelled']] },
    { name: 'email_sends', note: 'One row per email sent. Contains a few duplicate rows from a bad load.', cols: [
      ['send_id', 'INT', 'should be unique — isn’t always'], ['user_id', 'INT', '→ users'], ['campaign', 'TEXT', 'winback_1..3, spring_newsletter'],
      ['send_date', 'DATE', ''], ['opened', 'INT', '1/0'], ['clicked', 'INT', '1/0']] },
    { name: 'experiment_assignments', note: 'Win-back test: lapsed customers randomised on 2026-02-01.', cols: [
      ['user_id', 'INT', '→ users'], ['experiment', 'TEXT', 'winback_series'], ['variant', 'TEXT', 'treatment or control'], ['assigned_date', 'DATE', '']] },
    { name: 'marketing_spend', note: 'Daily paid media spend by channel and country.', cols: [
      ['spend_date', 'DATE', ''], ['channel', 'TEXT', 'paid_search, paid_social'], ['country', 'TEXT', ''],
      ['spend', 'DECIMAL', ''], ['clicks', 'INT', ''], ['impressions', 'INT', '']] }
  ];

  // ---------- Redshift-style helpers registered into SQLite ----------
  function parseD(s) { if (s == null) return null; var t = Date.parse(String(s).slice(0, 10) + 'T00:00:00Z'); return isNaN(t) ? null : new Date(t); }
  function fmt(d) { return d.toISOString().slice(0, 10); }
  function unit(u) { u = String(u).toLowerCase().replace(/s$/, ''); return u === 'd' ? 'day' : u === 'mon' ? 'month' : u; }
  var FUNCS = {
    DATE_TRUNC: function (u, s) {
      var d = parseD(s); if (!d) return null; u = unit(u);
      if (u === 'year') return d.getUTCFullYear() + '-01-01';
      if (u === 'quarter') return fmt(new Date(Date.UTC(d.getUTCFullYear(), Math.floor(d.getUTCMonth() / 3) * 3, 1)));
      if (u === 'month') return fmt(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)));
      if (u === 'week') { var w = (d.getUTCDay() + 6) % 7; return fmt(new Date(d.getTime() - w * DAY)); }
      return fmt(d);
    },
    DATEDIFF: function (u, a, b) {
      var x = parseD(a), y = parseD(b); if (!x || !y) return null; u = unit(u);
      if (u === 'month') return (y.getUTCFullYear() - x.getUTCFullYear()) * 12 + y.getUTCMonth() - x.getUTCMonth();
      if (u === 'year') return y.getUTCFullYear() - x.getUTCFullYear();
      if (u === 'week') return Math.floor((y - x) / DAY / 7);
      return Math.round((y - x) / DAY);
    },
    DATEADD: function (u, n, s) {
      var d = parseD(s); if (!d) return null; u = unit(u); n = Number(n);
      if (u === 'month') return fmt(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, d.getUTCDate())));
      if (u === 'year') return fmt(new Date(Date.UTC(d.getUTCFullYear() + n, d.getUTCMonth(), d.getUTCDate())));
      if (u === 'week') n *= 7;
      return fmt(new Date(d.getTime() + n * DAY));
    }
  };

  function buildDB(SQL) {
    var db = new SQL.Database(), data = generate();
    Object.keys(FUNCS).forEach(function (k) { db.create_function(k, FUNCS[k]); });
    if (db.create_aggregate) db.create_aggregate('MEDIAN', {
      init: function () { return []; }, step: function (a, v) { if (v != null) a.push(Number(v)); return a; },
      finalize: function (a) { if (!a.length) return null; a.sort(function (x, y) { return x - y; }); var m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; }
    });
    var types = { INT: 'INTEGER', DATE: 'TEXT', TEXT: 'TEXT', DECIMAL: 'REAL' };
    db.exec('BEGIN');
    SCHEMA.forEach(function (t) {
      db.exec('CREATE TABLE ' + t.name + ' (' + t.cols.map(function (c) { return c[0] + ' ' + types[c[1]]; }).join(', ') + ')');
      var st = db.prepare('INSERT INTO ' + t.name + ' VALUES (' + t.cols.map(function () { return '?'; }).join(',') + ')');
      data[t.name].forEach(function (row) { st.run(t.cols.map(function (c) { return row[c[0]]; })); });
      st.free();
    });
    db.exec('COMMIT');
    return db;
  }

  // ---------- lessons + exercises ----------
  var MODULES = [
    { id: 'm1', title: 'Filter and sort', why: 'Every query starts here. Interviewers watch for NULL handling and clean date filters.',
      points: [
        'Filter dates with a half-open range: <code>signup_date &gt;= \'2026-03-01\' AND signup_date &lt; \'2026-04-01\'</code>. It never misses the last day, even with timestamps.',
        '<code>= NULL</code> is never true. Use <code>IS NULL</code> / <code>IS NOT NULL</code>.',
        '<code>COALESCE(country, \'unknown\')</code> swaps NULL for a label.',
        'Always say what one row means before you write anything: “one row per user”.'],
      code: "SELECT user_id, signup_date, acquisition_channel\nFROM users\nWHERE country = 'GB'\n  AND signup_date >= '2026-03-01'\n  AND signup_date <  '2026-04-01'\nORDER BY signup_date DESC;" },
    { id: 'm2', title: 'Aggregate', why: 'Most live-test questions are “X by Y”. Conditional aggregation is the trick that separates seniors.',
      points: [
        'Every non-aggregated column in SELECT must be in GROUP BY.',
        '<code>WHERE</code> filters rows before grouping; <code>HAVING</code> filters groups after.',
        'Conditional aggregation: <code>SUM(CASE WHEN status = \'cancelled\' THEN 1 ELSE 0 END)</code> counts a subset inside one GROUP BY.',
        'Integer ÷ integer truncates in Redshift too. Write <code>100.0 * a / b</code>, and <code>NULLIF(b, 0)</code> to avoid dividing by zero.'],
      code: "SELECT service,\n       COUNT(*) AS bookings,\n       SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled,\n       ROUND(100.0 * SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) / COUNT(*), 1) AS cancel_pct\nFROM bookings\nGROUP BY service\nHAVING COUNT(*) > 100\nORDER BY bookings DESC;" },
    { id: 'm3', title: 'Join', why: 'Wrong joins are the #1 way SQL tests go wrong: lost rows (INNER when you needed LEFT) and inflated sums (fan-out).',
      points: [
        '<code>LEFT JOIN</code> keeps every row on the left. A filter on the right table belongs in <code>ON</code>, not <code>WHERE</code>, or you silently turn it into an INNER join.',
        'Anti-join (“users who never booked”): <code>LEFT JOIN … WHERE b.user_id IS NULL</code>, or <code>NOT EXISTS</code>.',
        'Fan-out: joining one-to-many multiplies rows. Aggregate each side to the same grain first, then join.',
        'Check duplicates before trusting a key: <code>GROUP BY key HAVING COUNT(*) &gt; 1</code>.'],
      code: "-- users who never made a booking\nSELECT u.acquisition_channel, COUNT(*) AS never_booked\nFROM users u\nLEFT JOIN bookings b ON b.user_id = u.user_id\nWHERE b.user_id IS NULL\nGROUP BY u.acquisition_channel;" },
    { id: 'm4', title: 'Build in steps with CTEs', why: 'In a live SQL test, CTEs let you show your thinking one step at a time and debug each step on its own.',
      points: [
        '<code>WITH step AS (…)</code> names a result you can query like a table.',
        'Typical shape: 1) get to one row per user, 2) add flags, 3) aggregate.',
        'Run each CTE alone with <code>SELECT * FROM step LIMIT 10</code> to sanity-check before going on.',
        'Redshift date helpers work here: <code>DATEDIFF(\'day\', a, b)</code>, <code>DATE_TRUNC(\'month\', d)</code>, <code>DATEADD(\'day\', 30, d)</code>.'],
      code: "WITH per_user AS (\n  SELECT user_id,\n         MIN(booking_date) AS first_booking,\n         SUM(CASE WHEN status = 'completed' THEN gross_value ELSE 0 END) AS revenue\n  FROM bookings\n  GROUP BY user_id\n)\nSELECT u.acquisition_channel,\n       ROUND(AVG(p.revenue), 2) AS avg_ltv\nFROM per_user p\nJOIN users u ON u.user_id = p.user_id\nGROUP BY u.acquisition_channel;" },
    { id: 'm5', title: 'Window functions', why: 'Almost guaranteed in a senior SQL test: first event per user, top-N per group, previous value, running totals.',
      points: [
        '<code>fn() OVER (PARTITION BY group ORDER BY sort)</code> — computes per row without collapsing rows.',
        '<code>ROW_NUMBER()</code> = unique 1,2,3; <code>RANK()</code> leaves gaps on ties; <code>DENSE_RANK()</code> doesn’t.',
        '<code>LAG(col)</code> / <code>LEAD(col)</code> read the previous / next row in the partition.',
        'You can’t filter on a window result in the same SELECT’s WHERE — wrap it in a CTE, then <code>WHERE rn = 1</code>.'],
      code: "WITH ranked AS (\n  SELECT b.*,\n         ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY booking_date, booking_id) AS rn\n  FROM bookings b\n)\nSELECT user_id, booking_id, booking_date, service\nFROM ranked\nWHERE rn = 1;" },
    { id: 'm6', title: 'Dates, cohorts and growth', why: 'Marketing analytics is time series: month-over-month, cohorts, “within N days”.',
      points: [
        'Bucket with <code>DATE_TRUNC(\'month\', signup_date)</code>, then GROUP BY that.',
        'Month-over-month: aggregate per month in a CTE, then <code>LAG(metric) OVER (ORDER BY month)</code>.',
        '“Within 30 days of signup” → <code>DATEDIFF(\'day\', signup_date, booking_date) BETWEEN 0 AND 30</code>.',
        'Recent cohorts haven’t had time to mature — say so, or exclude them.'],
      code: "WITH m AS (\n  SELECT DATE_TRUNC('month', signup_date) AS month, COUNT(*) AS signups\n  FROM users GROUP BY 1\n)\nSELECT month, signups,\n       ROUND(100.0 * (signups - LAG(signups) OVER (ORDER BY month))\n             / LAG(signups) OVER (ORDER BY month), 1) AS mom_pct\nFROM m ORDER BY month;" },
    { id: 'm7', title: 'Marketing analytics patterns', why: 'The questions marketing analytics teams ask most: CAC, payback, experiment readouts and email funnels.',
      points: [
        'CAC = spend ÷ new customers, at the same grain (channel × month). Aggregate spend and users separately, then join.',
        'Experiment readout: start from <code>experiment_assignments</code> (everyone randomised), LEFT JOIN outcomes. Intent-to-treat — don’t drop people who didn’t open.',
        'Windowed outcomes: count the event only if it falls between <code>assigned_date</code> and <code>DATEADD(\'day\', 60, assigned_date)</code>.',
        'Deduplicate before computing rates: <code>SELECT DISTINCT</code> or <code>ROW_NUMBER() … = 1</code>.'],
      code: "WITH s AS (\n  SELECT DATE_TRUNC('month', spend_date) AS month, channel, SUM(spend) AS spend\n  FROM marketing_spend GROUP BY 1, 2\n), n AS (\n  SELECT DATE_TRUNC('month', signup_date) AS month, acquisition_channel AS channel, COUNT(*) AS new_users\n  FROM users GROUP BY 1, 2\n)\nSELECT s.month, s.channel, n.new_users,\n       ROUND(s.spend / n.new_users, 2) AS cac\nFROM s JOIN n ON n.month = s.month AND n.channel = s.channel\nORDER BY s.month, s.channel;" }
  ];

  var EX = [
    // m1
    { m: 'm1', level: 1, title: 'March GB signups', ordered: true,
      prompt: 'List users from GB who signed up in March 2026: <code>user_id</code>, <code>signup_date</code>, <code>acquisition_channel</code>. Newest first; ties by <code>user_id</code>.',
      hint: 'Half-open date range, then ORDER BY signup_date DESC, user_id.',
      sol: "SELECT user_id, signup_date, acquisition_channel\nFROM users\nWHERE country = 'GB'\n  AND signup_date >= '2026-03-01'\n  AND signup_date < '2026-04-01'\nORDER BY signup_date DESC, user_id;" },
    { m: 'm1', level: 1, title: 'Missing countries', ordered: false,
      prompt: 'How many users have no country recorded? Return one number.',
      hint: 'country = NULL returns nothing. What operator works with NULL?',
      sol: "SELECT COUNT(*) AS users_without_country\nFROM users\nWHERE country IS NULL;" },
    { m: 'm1', level: 1, title: 'Big boarding bookings', ordered: true,
      prompt: 'Show the 5 highest-value <em>completed</em> boarding bookings: <code>booking_id</code>, <code>user_id</code>, <code>gross_value</code>. Highest first.',
      hint: 'Two conditions in WHERE, ORDER BY … DESC, LIMIT 5.',
      sol: "SELECT booking_id, user_id, gross_value\nFROM bookings\nWHERE service = 'boarding' AND status = 'completed'\nORDER BY gross_value DESC\nLIMIT 5;" },
    // m2
    { m: 'm2', level: 1, title: 'Users per channel', ordered: true,
      prompt: 'Count users per <code>acquisition_channel</code>. Biggest channel first.',
      hint: 'GROUP BY the channel, ORDER BY the count.',
      sol: "SELECT acquisition_channel, COUNT(*) AS users\nFROM users\nGROUP BY acquisition_channel\nORDER BY users DESC;" },
    { m: 'm2', level: 2, title: 'Service revenue', ordered: true,
      prompt: 'For completed bookings only: per <code>service</code>, the number of bookings, total revenue and average booking value (both rounded to 2 decimals). Keep only services with more than 200 completed bookings. Highest revenue first.',
      hint: 'WHERE for the status, HAVING for the 200 threshold.',
      sol: "SELECT service,\n       COUNT(*) AS bookings,\n       ROUND(SUM(gross_value), 2) AS revenue,\n       ROUND(AVG(gross_value), 2) AS avg_value\nFROM bookings\nWHERE status = 'completed'\nGROUP BY service\nHAVING COUNT(*) > 200\nORDER BY revenue DESC;" },
    { m: 'm2', level: 2, title: 'Cancellation rate by country', ordered: false,
      prompt: 'Per user country (show NULL as <code>\'unknown\'</code>): total bookings, cancelled bookings, and cancellation rate as a percentage rounded to 1 decimal.',
      hint: 'Join bookings to users. COALESCE for the label; SUM(CASE WHEN …) for the cancelled count; 100.0 * to avoid integer division.',
      sol: "SELECT COALESCE(u.country, 'unknown') AS country,\n       COUNT(*) AS bookings,\n       SUM(CASE WHEN b.status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled,\n       ROUND(100.0 * SUM(CASE WHEN b.status = 'cancelled' THEN 1 ELSE 0 END) / COUNT(*), 1) AS cancel_pct\nFROM bookings b\nJOIN users u ON u.user_id = b.user_id\nGROUP BY COALESCE(u.country, 'unknown');" },
    // m3
    { m: 'm3', level: 2, title: 'Never booked', ordered: false,
      prompt: 'Per <code>acquisition_channel</code>: total users, users who never made any booking, and the never-booked share in % (1 decimal).',
      hint: 'LEFT JOIN to a list of users who booked (SELECT DISTINCT user_id FROM bookings) so you don’t fan out.',
      sol: "WITH bookers AS (\n  SELECT DISTINCT user_id FROM bookings\n)\nSELECT u.acquisition_channel,\n       COUNT(*) AS users,\n       SUM(CASE WHEN b.user_id IS NULL THEN 1 ELSE 0 END) AS never_booked,\n       ROUND(100.0 * SUM(CASE WHEN b.user_id IS NULL THEN 1 ELSE 0 END) / COUNT(*), 1) AS never_booked_pct\nFROM users u\nLEFT JOIN bookers b ON b.user_id = u.user_id\nGROUP BY u.acquisition_channel;" },
    { m: 'm3', level: 2, title: 'Revenue by acquisition channel', ordered: true,
      prompt: 'Completed booking revenue per <code>acquisition_channel</code> (rounded to 2), plus revenue per <em>user in that channel</em> — including users with zero bookings. Highest revenue first.',
      hint: 'Aggregate revenue per user first, then LEFT JOIN from users so non-bookers count in the denominator. COALESCE their revenue to 0.',
      sol: "WITH rev AS (\n  SELECT user_id, SUM(gross_value) AS revenue\n  FROM bookings\n  WHERE status = 'completed'\n  GROUP BY user_id\n)\nSELECT u.acquisition_channel,\n       ROUND(SUM(COALESCE(r.revenue, 0)), 2) AS revenue,\n       ROUND(SUM(COALESCE(r.revenue, 0)) / COUNT(*), 2) AS revenue_per_user\nFROM users u\nLEFT JOIN rev r ON r.user_id = u.user_id\nGROUP BY u.acquisition_channel\nORDER BY revenue DESC;" },
    { m: 'm3', level: 2, title: 'Find the duplicates', ordered: false,
      prompt: '<code>send_id</code> should be unique in <code>email_sends</code>. Return every <code>send_id</code> that appears more than once, with how many times.',
      hint: 'GROUP BY send_id HAVING COUNT(*) > 1.',
      sol: "SELECT send_id, COUNT(*) AS copies\nFROM email_sends\nGROUP BY send_id\nHAVING COUNT(*) > 1;" },
    // m4
    { m: 'm4', level: 2, title: 'Booked within 7 days', ordered: false,
      prompt: 'Per <code>acquisition_channel</code>: users, and the % (1 decimal) whose <em>first</em> booking (any status) came within 7 days of signup (0–7 days inclusive).',
      hint: 'CTE 1: first booking date per user (MIN). Then LEFT JOIN from users and use DATEDIFF(\'day\', signup_date, first_booking) <= 7.',
      sol: "WITH first_b AS (\n  SELECT user_id, MIN(booking_date) AS first_booking\n  FROM bookings\n  GROUP BY user_id\n)\nSELECT u.acquisition_channel,\n       COUNT(*) AS users,\n       ROUND(100.0 * SUM(CASE WHEN DATEDIFF('day', u.signup_date, f.first_booking) BETWEEN 0 AND 7 THEN 1 ELSE 0 END) / COUNT(*), 1) AS booked_7d_pct\nFROM users u\nLEFT JOIN first_b f ON f.user_id = u.user_id\nGROUP BY u.acquisition_channel;" },
    { m: 'm4', level: 3, title: 'Repeat customers by platform', ordered: false,
      prompt: 'Among users with at least one <em>completed</em> booking: per <code>platform</code>, how many customers, and what % (1 decimal) have 2 or more completed bookings.',
      hint: 'CTE: completed bookings per user. Then join to users and use conditional aggregation on the count.',
      sol: "WITH c AS (\n  SELECT user_id, COUNT(*) AS completed\n  FROM bookings\n  WHERE status = 'completed'\n  GROUP BY user_id\n)\nSELECT u.platform,\n       COUNT(*) AS customers,\n       ROUND(100.0 * SUM(CASE WHEN c.completed >= 2 THEN 1 ELSE 0 END) / COUNT(*), 1) AS repeat_pct\nFROM c\nJOIN users u ON u.user_id = c.user_id\nGROUP BY u.platform;" },
    // m5
    { m: 'm5', level: 2, title: 'First booking per user', ordered: false,
      prompt: 'For every user who booked: their first booking’s <code>user_id</code>, <code>booking_id</code>, <code>booking_date</code>, <code>service</code>. Break date ties with the lower <code>booking_id</code>.',
      hint: 'ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY booking_date, booking_id), then keep rn = 1.',
      sol: "WITH ranked AS (\n  SELECT user_id, booking_id, booking_date, service,\n         ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY booking_date, booking_id) AS rn\n  FROM bookings\n)\nSELECT user_id, booking_id, booking_date, service\nFROM ranked\nWHERE rn = 1;" },
    { m: 'm5', level: 3, title: 'Top 3 customers per country', ordered: false,
      prompt: 'For each known country (skip NULL): the top 3 users by completed revenue — <code>country</code>, <code>user_id</code>, <code>revenue</code> (2 decimals), <code>rank</code>. Use ROW_NUMBER so exactly 3 per country.',
      hint: 'Revenue per user in a CTE, join users, ROW_NUMBER() OVER (PARTITION BY country ORDER BY revenue DESC, user_id), filter ≤ 3.',
      sol: "WITH rev AS (\n  SELECT b.user_id, u.country, SUM(b.gross_value) AS revenue\n  FROM bookings b\n  JOIN users u ON u.user_id = b.user_id\n  WHERE b.status = 'completed' AND u.country IS NOT NULL\n  GROUP BY b.user_id, u.country\n), r AS (\n  SELECT country, user_id, revenue,\n         ROW_NUMBER() OVER (PARTITION BY country ORDER BY revenue DESC, user_id) AS rnk\n  FROM rev\n)\nSELECT country, user_id, ROUND(revenue, 2) AS revenue, rnk\nFROM r\nWHERE rnk <= 3;" },
    { m: 'm5', level: 3, title: 'Time to second booking', ordered: false,
      prompt: 'Per <code>acquisition_channel</code>: the average number of days between a user’s 1st and 2nd <em>completed</em> booking (1 decimal), and how many users that average is based on.',
      hint: 'LAG(booking_date) OVER (PARTITION BY user_id ORDER BY booking_date, booking_id) plus ROW_NUMBER; keep rn = 2.',
      sol: "WITH c AS (\n  SELECT user_id, booking_date,\n         ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY booking_date, booking_id) AS rn,\n         LAG(booking_date) OVER (PARTITION BY user_id ORDER BY booking_date, booking_id) AS prev_date\n  FROM bookings\n  WHERE status = 'completed'\n)\nSELECT u.acquisition_channel,\n       ROUND(AVG(DATEDIFF('day', c.prev_date, c.booking_date)), 1) AS avg_days_to_2nd,\n       COUNT(*) AS users\nFROM c\nJOIN users u ON u.user_id = c.user_id\nWHERE c.rn = 2\nGROUP BY u.acquisition_channel;" },
    { m: 'm5', level: 2, title: 'Running revenue total', ordered: true,
      prompt: 'Completed revenue per month (from <code>booking_date</code>) and a running total since the start. Columns: <code>month</code>, <code>revenue</code>, <code>running_revenue</code>, both rounded to 2. Oldest month first.',
      hint: 'Aggregate by DATE_TRUNC(\'month\', …) in a CTE, then SUM(revenue) OVER (ORDER BY month).',
      sol: "WITH m AS (\n  SELECT DATE_TRUNC('month', booking_date) AS month, SUM(gross_value) AS revenue\n  FROM bookings\n  WHERE status = 'completed'\n  GROUP BY 1\n)\nSELECT month,\n       ROUND(revenue, 2) AS revenue,\n       ROUND(SUM(revenue) OVER (ORDER BY month ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW), 2) AS running_revenue\nFROM m\nORDER BY month;" },
    // m6
    { m: 'm6', level: 2, title: 'Month-over-month signups', ordered: true,
      prompt: 'Signups per month with the month-over-month change in % (1 decimal). The first month’s change is NULL. Oldest first.',
      hint: 'CTE with DATE_TRUNC + COUNT, then LAG(signups) OVER (ORDER BY month).',
      sol: "WITH m AS (\n  SELECT DATE_TRUNC('month', signup_date) AS month, COUNT(*) AS signups\n  FROM users\n  GROUP BY 1\n)\nSELECT month, signups,\n       ROUND(100.0 * (signups - LAG(signups) OVER (ORDER BY month)) / LAG(signups) OVER (ORDER BY month), 1) AS mom_pct\nFROM m\nORDER BY month;" },
    { m: 'm6', level: 3, title: '90-day conversion by cohort', ordered: true,
      prompt: 'Signup-month cohorts from July 2025 to March 2026 (later cohorts haven’t had 90 days yet). Per cohort: users, and % (1 decimal) with a completed booking within 90 days of signup. Oldest first.',
      hint: 'Use EXISTS or a LEFT JOIN to a per-user flag. Booking must be completed and DATEDIFF between 0 and 90.',
      sol: "WITH flags AS (\n  SELECT u.user_id,\n         DATE_TRUNC('month', u.signup_date) AS cohort,\n         MAX(CASE WHEN b.status = 'completed'\n                   AND DATEDIFF('day', u.signup_date, b.booking_date) BETWEEN 0 AND 90\n                  THEN 1 ELSE 0 END) AS converted_90d\n  FROM users u\n  LEFT JOIN bookings b ON b.user_id = u.user_id\n  WHERE u.signup_date < '2026-04-01'\n  GROUP BY u.user_id, DATE_TRUNC('month', u.signup_date)\n)\nSELECT cohort, COUNT(*) AS users,\n       ROUND(100.0 * SUM(converted_90d) / COUNT(*), 1) AS conv_90d_pct\nFROM flags\nGROUP BY cohort\nORDER BY cohort;" },
    { m: 'm6', level: 3, title: 'Cohort retention grid', ordered: true,
      prompt: 'For each signup-month cohort: users, and % (1 decimal) who had a completed booking in month 0, month 1 and month 2 after signup (month offset = calendar months between signup month and booking month). Oldest first.',
      hint: 'DATEDIFF(\'month\', signup_date, booking_date) gives the offset. Collapse to one row per user × offset with DISTINCT, then COUNT(DISTINCT CASE WHEN offset = k THEN user_id END).',
      sol: "WITH act AS (\n  SELECT DISTINCT b.user_id,\n         DATEDIFF('month', u.signup_date, b.booking_date) AS m_offset\n  FROM bookings b\n  JOIN users u ON u.user_id = b.user_id\n  WHERE b.status = 'completed'\n), coh AS (\n  SELECT user_id, DATE_TRUNC('month', signup_date) AS cohort FROM users\n)\nSELECT c.cohort,\n       COUNT(DISTINCT c.user_id) AS users,\n       ROUND(100.0 * COUNT(DISTINCT CASE WHEN a.m_offset = 0 THEN a.user_id END) / COUNT(DISTINCT c.user_id), 1) AS m0_pct,\n       ROUND(100.0 * COUNT(DISTINCT CASE WHEN a.m_offset = 1 THEN a.user_id END) / COUNT(DISTINCT c.user_id), 1) AS m1_pct,\n       ROUND(100.0 * COUNT(DISTINCT CASE WHEN a.m_offset = 2 THEN a.user_id END) / COUNT(DISTINCT c.user_id), 1) AS m2_pct\nFROM coh c\nLEFT JOIN act a ON a.user_id = c.user_id\nGROUP BY c.cohort\nORDER BY c.cohort;" },
    // m7
    { m: 'm7', level: 3, title: 'CAC by channel', ordered: true,
      prompt: 'For paid channels only, per month and channel: spend (2 decimals), new users from <code>users.acquisition_channel</code>, and CAC = spend ÷ new users (2 decimals). Order by month, then channel.',
      hint: 'Aggregate spend and signups separately to month × channel, then join. Joining raw daily spend to users would multiply rows.',
      sol: "WITH s AS (\n  SELECT DATE_TRUNC('month', spend_date) AS month, channel, SUM(spend) AS spend\n  FROM marketing_spend\n  GROUP BY 1, 2\n), n AS (\n  SELECT DATE_TRUNC('month', signup_date) AS month, acquisition_channel AS channel, COUNT(*) AS new_users\n  FROM users\n  WHERE acquisition_channel IN ('paid_search', 'paid_social')\n  GROUP BY 1, 2\n)\nSELECT s.month, s.channel,\n       ROUND(s.spend, 2) AS spend,\n       n.new_users,\n       ROUND(s.spend / n.new_users, 2) AS cac\nFROM s\nJOIN n ON n.month = s.month AND n.channel = s.channel\nORDER BY s.month, s.channel;" },
    { m: 'm7', level: 3, title: 'Win-back experiment readout', ordered: true,
      prompt: 'For <code>winback_series</code>: per variant, users assigned, users with a <em>completed</em> booking within 60 days of <code>assigned_date</code> (day 0 to 59), and the rebook rate in % (2 decimals). Then, on the treatment row, think about the lift vs control.',
      hint: 'Start FROM experiment_assignments (intent-to-treat). LEFT JOIN bookings with the status and date window in the ON clause; COUNT(DISTINCT b.user_id).',
      sol: "SELECT a.variant,\n       COUNT(DISTINCT a.user_id) AS users,\n       COUNT(DISTINCT b.user_id) AS rebooked,\n       ROUND(100.0 * COUNT(DISTINCT b.user_id) / COUNT(DISTINCT a.user_id), 2) AS rebook_pct\nFROM experiment_assignments a\nLEFT JOIN bookings b\n  ON b.user_id = a.user_id\n AND b.status = 'completed'\n AND b.booking_date >= a.assigned_date\n AND b.booking_date < DATEADD('day', 60, a.assigned_date)\nWHERE a.experiment = 'winback_series'\nGROUP BY a.variant\nORDER BY a.variant;" },
    { m: 'm7', level: 3, title: 'Email funnel, deduplicated', ordered: true,
      prompt: 'For the three <code>winback_%</code> emails, per campaign: sends, open rate % and click-through rate % (clicks ÷ sends), both 1 decimal — after removing the duplicate rows. Order by campaign.',
      hint: 'Dedupe first: SELECT DISTINCT * in a CTE (or ROW_NUMBER over send_id). Filter with campaign LIKE \'winback_%\'.',
      sol: "WITH s AS (\n  SELECT DISTINCT send_id, user_id, campaign, send_date, opened, clicked\n  FROM email_sends\n  WHERE campaign LIKE 'winback_%'\n)\nSELECT campaign,\n       COUNT(*) AS sends,\n       ROUND(100.0 * SUM(opened) / COUNT(*), 1) AS open_pct,\n       ROUND(100.0 * SUM(clicked) / COUNT(*), 1) AS ctr_pct\nFROM s\nGROUP BY campaign\nORDER BY campaign;" },
    { m: 'm7', level: 3, title: '90-day payback by paid channel', ordered: true,
      prompt: 'Users who signed up Jul 2025–Mar 2026 via paid channels. Per channel: total spend over the same months (2 decimals), new users, CAC, average completed revenue per user in their first 90 days (2 decimals), and the ratio of that revenue to CAC (2 decimals). Order by channel.',
      hint: 'Three CTEs: spend per channel (spend_date < \'2026-04-01\'), 90-day revenue per user (LEFT JOIN so non-bookers count as 0), then join on channel.',
      sol: "WITH s AS (\n  SELECT channel, SUM(spend) AS spend\n  FROM marketing_spend\n  WHERE spend_date < '2026-04-01'\n  GROUP BY channel\n), r AS (\n  SELECT u.user_id, u.acquisition_channel AS channel,\n         SUM(CASE WHEN b.status = 'completed'\n                   AND DATEDIFF('day', u.signup_date, b.booking_date) BETWEEN 0 AND 90\n                  THEN b.gross_value ELSE 0 END) AS rev90\n  FROM users u\n  LEFT JOIN bookings b ON b.user_id = u.user_id\n  WHERE u.signup_date < '2026-04-01'\n    AND u.acquisition_channel IN ('paid_search', 'paid_social')\n  GROUP BY u.user_id, u.acquisition_channel\n), c AS (\n  SELECT channel, COUNT(*) AS new_users, AVG(rev90) AS avg_rev90\n  FROM r GROUP BY channel\n)\nSELECT c.channel,\n       ROUND(s.spend, 2) AS spend,\n       c.new_users,\n       ROUND(s.spend / c.new_users, 2) AS cac,\n       ROUND(c.avg_rev90, 2) AS avg_rev90,\n       ROUND(c.avg_rev90 / (s.spend / c.new_users), 2) AS rev90_to_cac\nFROM c\nJOIN s ON s.channel = c.channel\nORDER BY c.channel;" }
  ];
  EX.forEach(function (e, i) { e.id = 'ex' + (i + 1); });

  var api = { generate: generate, buildDB: buildDB, SCHEMA: SCHEMA, MODULES: MODULES, EX: EX, FUNCS: FUNCS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.COURSE = api;
})(this);
