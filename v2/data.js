/* Martech practice dataset for a fictional coffee roaster that sells online (D2C) and to cafés (wholesale leads).
   Deterministic: same seed, same numbers everywhere. Works in the browser (window.MARTECH) and Node (module.exports).
   Tables: events (GA4 BigQuery-export shape, incl. intraday rows), ad_spend, crm_leads, crm_opportunities. */
(function (root) {
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var r = null;
  function pick(items) { var tot = 0, i; for (i = 0; i < items.length; i++) tot += items[i][1]; var x = r() * tot; for (i = 0; i < items.length; i++) { x -= items[i][1]; if (x < 0) return items[i][0]; } return items[items.length - 1][0]; }
  function rint(a, b) { return a + Math.floor(r() * (b - a + 1)); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  var DAY = 86400000;
  var START = Date.UTC(2026, 8, 1), END = Date.UTC(2026, 10, 30); // Sep 1 – Nov 30 2026 (property/account time)
  var DST_END = Date.UTC(2026, 10, 1, 6); // New York leaves daylight time on Sun 1 Nov 2026, 06:00 UTC
  function nyOffset(utc) { return utc < DST_END ? 4 : 5; }
  function nyDate(utc) { var d = new Date(utc - nyOffset(utc) * 3600000); return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()); }
  function isoDay(ms) { return new Date(ms).toISOString().slice(0, 10); }
  function isoTs(ms) { return new Date(ms).toISOString().replace('T', ' ').slice(0, 19); }

  // ---- paid campaigns (platform name casing differs from utm_campaign on purpose) ----
  var CAMPAIGNS = [
    { platform: 'google_ads', name: 'Brand_Search', utm: 'brand_search', source: 'google', medium: 'cpc', daily: 14, cpc: 0.85, ctr: 0.09, buy: 2.2, lead: 0.01, leadQ: 0.3 },
    { platform: 'google_ads', name: 'NonBrand_Coffee', utm: 'nonbrand_coffee', source: 'google', medium: 'cpc', daily: 26, cpc: 1.55, ctr: 0.035, buy: 1.0, lead: 0.16, leadQ: 0.4 },
    { platform: 'google_ads', name: 'NonBrand_Broad', utm: 'nonbrand_broad', source: 'google', medium: 'cpc', daily: 22, cpc: 1.05, ctr: 0.022, buy: 0.25, lead: 0.2, leadQ: 0.06, from: Date.UTC(2026, 10, 1) },
    { platform: 'meta', name: 'prospecting_reels', utm: 'prospecting_reels', source: 'meta', medium: 'paid_social', daily: 18, cpc: 0.72, ctr: 0.011, buy: 0.45, lead: 0.005, leadQ: 0.15 },
    { platform: 'meta', name: 'retargeting', utm: 'retargeting', source: 'meta', medium: 'paid_social', daily: 7, cpc: 0.55, ctr: 0.014, buy: 1.8, lead: 0.005, leadQ: 0.2 },
    { platform: 'linkedin', name: 'Wholesale_Cafes', utm: 'wholesale_cafes', source: 'linkedin', medium: 'paid_social', daily: 22, cpc: 5.8, ctr: 0.007, buy: 0.05, lead: 0.30, leadQ: 0.5, weekdays: true }
  ];
  var ORGANIC = [
    { source: 'google', medium: 'organic', perDay: 14, buy: 0.9, lead: 0.08, leadQ: 0.35 },
    { source: '(direct)', medium: '(none)', perDay: 9, buy: 1.3, lead: 0.06, leadQ: 0.35 },
    { source: 'newsletter', medium: 'email', perDay: 0, buy: 1.6, lead: 0.005, leadQ: 0.2 },
    { source: 'coffeereview.com', medium: 'referral', perDay: 2, buy: 1.0, lead: 0.02, leadQ: 0.25 }
  ];
  var ITEMS = [
    ['SKU-101', 'Ethiopia Guji', 'Single origin', 18], ['SKU-102', 'Colombia Huila', 'Single origin', 16],
    ['SKU-201', 'House Espresso', 'Blends', 14], ['SKU-202', 'Morning Blend', 'Blends', 13],
    ['SKU-301', 'Pour-over Kit', 'Equipment', 39], ['SKU-302', 'Burr Grinder', 'Equipment', 89],
    ['SKU-401', 'Monthly Subscription', 'Subscription', 32]
  ];
  var PAGES = { home: ['/', 'Home'], shop: ['/shop', 'Shop'], product: ['/shop/', 'Product'], cart: ['/cart', 'Cart'], checkout: ['/checkout', 'Checkout'], thanks: ['/thank-you', 'Order confirmed'], wholesale: ['/wholesale', 'Wholesale'], blog: ['/blog/brew-guide', 'Brew guide'] };

  function generate() {
    r = rng(20261207);
    var events = [], spend = [], leads = [], opps = [];
    var returns = [], users = [], uid = 0, txn = 100000, leadId = 5000, oppId = 9000, usedSessionIds = {};

    function newUser(ch, at) {
      var u = { id: String(1000000000 + rint(0, 899999999)) + '.' + String(1690000000 + (uid++)), first: { source: ch.source, medium: ch.medium, name: ch.utm || '(direct)' },
        device: pick([['mobile', 62], ['desktop', 34], ['tablet', 4]]), country: pick([['United States', 78], ['Canada', 12], ['United Kingdom', 10]]), internal: false, last: at };
      users.push(u); return u;
    }
    function getUser(ch, at) {
      if (users.length > 50 && r() < 0.28) { // returning visitor, biased to recent ones
        var u = users[users.length - 1 - Math.floor(Math.pow(r(), 2) * Math.min(users.length, 1500))];
        if (!u.internal && !u.bot) { u.last = at; return u; }
      }
      return newUser(ch, at);
    }
    function param(k, v) { // only the populated field is written; the loader fills the others with NULL
      return { key: k, value: typeof v === 'string' ? { string_value: v } : Math.floor(v) === v ? { int_value: v } : { double_value: v } };
    }
    function emit(u, sess, name, t, extra, ecommerce, items) {
      var p = [param('ga_session_id', sess.id), param('page_location', sess.loc), param('page_title', sess.title)];
      if (sess.tagParams && sess.first) { sess.tagParams.forEach(function (x) { p.push(param(x[0], x[1])); }); }
      if (u.internal) p.push(param('traffic_type', 'internal'));
      (extra || []).forEach(function (x) { p.push(param(x[0], x[1])); });
      sess.first = false;
      events.push({ event_date: nyDate(t * 1000), event_timestamp: t * 1000000, event_name: name, user_pseudo_id: u.id, event_params: p,
        device: { category: u.device }, geo: { country: u.country }, traffic_source: u.first,
        ecommerce: ecommerce || null, items: items || [], _t: t });
    }
    function page(sess, key, suffix) { sess.loc = 'https://brewlab.example' + PAGES[key][0] + (suffix || '') + (sess.qs && sess.firstPage ? sess.qs : ''); sess.title = PAGES[key][1]; sess.firstPage = false; }

    function session(ch, dayMs, opts) {
      opts = opts || {};
      var startUtc = dayMs + (nyOffset(dayMs + 12 * 3600000) * 3600000) + rint(6 * 3600, 23 * 3600 + 3000) * 1000; // 6am–11pm New York
      var u = opts.user || getUser(ch, startUtc);
      var sid = Math.floor(startUtc / 1000);
      if (opts.collide && usedSessionIds.list && usedSessionIds.list.length) { var o = usedSessionIds.list[rint(0, usedSessionIds.list.length - 1)]; sid = o.sid; startUtc = o.t; }
      (usedSessionIds.list = usedSessionIds.list || []).push({ sid: sid, t: startUtc });
      var sess = { id: sid, first: true, firstPage: true, qs: '', tagParams: null };
      if (ch.utm || ch.medium === 'email' || ch.medium === 'organic' || ch.medium === 'referral') {
        var src = ch.source, med = ch.medium, camp = ch.utm || (ch.medium === 'email' ? opts.emailCampaign : null);
        if (ch.source === 'google' && ch.medium === 'cpc' && r() < 0.1) src = 'Google';      // hand-tagged links
        if (ch.source === 'meta' && r() < 0.06) med = null;                                    // utm_medium forgotten
        if (ch.medium === 'email' && r() < 0.3) camp = '';                                     // empty utm_campaign
        if (ch.utm || ch.medium === 'email') {
          var qs = [], tp = [];
          qs.push('utm_source=' + src); tp.push(['source', src]);
          if (med) { qs.push('utm_medium=' + med); tp.push(['medium', med]); }
          qs.push('utm_campaign=' + (camp || '')); tp.push(['campaign', camp || '']);
          if (ch.source === 'google' && ch.medium === 'cpc' && src !== 'Google') { var g = 'Cj0K' + Math.floor(r() * 1e10).toString(36); qs.push('gclid=' + g); tp.push(['gclid', g]); sess.gclid = g; }
          if (ch.source === 'meta') qs.push('fbclid=IwAR' + Math.floor(r() * 1e10).toString(36));
          sess.qs = '?' + qs.join('&'); sess.tagParams = tp;
        } else { sess.tagParams = [['source', src], ['medium', med]]; }
        sess.src = src; sess.med = med; sess.camp = camp;
      } else { sess.src = '(direct)'; sess.med = '(none)'; }
      var t = Math.floor(startUtc / 1000);
      var landing = opts.landing || pick([['home', 40], ['shop', 30], ['product', 20], ['blog', 10]]);
      if (ch.utm === 'wholesale_cafes' || (ch.utm === 'nonbrand_broad' && r() < 0.2)) landing = 'wholesale';
      page(sess, landing, landing === 'product' ? 'ethiopia-guji' : '');
      emit(u, sess, 'session_start', t); emit(u, sess, 'page_view', t);
      if (opts.bot) { for (var b = 0; b < 420; b++) { t += rint(1, 3); page(sess, pick([['shop', 1], ['product', 3], ['blog', 1]]), 'p' + b); emit(u, sess, 'page_view', t); } return; }
      var mult = opts.buy || ch.buy || 1, item = ITEMS[pick(ITEMS.map(function (x, i) { return [i, x[2] === 'Equipment' ? 1 : 3]; }))];
      var toWholesale = landing === 'wholesale' || r() < (ch.lead || 0.01);
      // browse
      if (landing !== 'shop' && landing !== 'product' && r() < 0.55) { t += rint(8, 90); page(sess, 'shop'); emit(u, sess, 'page_view', t); }
      var viewed = landing === 'product' || r() < 0.5;
      if (viewed) {
        if (landing !== 'product') { t += rint(5, 80); page(sess, 'product', item[1].toLowerCase().replace(/ /g, '-')); emit(u, sess, 'page_view', t); }
        var it = [{ item_id: item[0], item_name: item[1], item_category: item[2], price: item[3], quantity: 1 }];
        emit(u, sess, 'view_item', t + 1, [['currency', 'USD'], ['value', item[3]]], null, it);
        var buyNow = r() < 0.1;
        if (buyNow || r() < Math.min(0.85, 0.25 * mult)) {
          var qty = r() < 0.2 ? 2 : 1, cartItems = [{ item_id: item[0], item_name: item[1], item_category: item[2], price: item[3], quantity: qty }];
          if (r() < 0.25) { var i2 = ITEMS[rint(0, 3)]; cartItems.push({ item_id: i2[0], item_name: i2[1], item_category: i2[2], price: i2[3], quantity: 1 }); }
          var value = cartItems.reduce(function (s, x) { return s + x.price * x.quantity; }, 0);
          if (!buyNow) { t += rint(10, 120); emit(u, sess, 'add_to_cart', t, [['currency', 'USD'], ['value', value]], null, cartItems); page(sess, 'cart'); emit(u, sess, 'page_view', t + 2); }
          if (r() < 0.62) {
            t += rint(15, 200); page(sess, 'checkout'); emit(u, sess, 'page_view', t); emit(u, sess, 'begin_checkout', t + 1, [['currency', 'USD'], ['value', value]], null, cartItems);
            if (r() < Math.min(0.9, 0.6 + 0.05 * mult)) {
              t += rint(40, 400); var id = (u.internal ? 'TEST-' : 'T') + (txn++);
              page(sess, 'thanks'); emit(u, sess, 'page_view', t);
              var ec = { transaction_id: id, purchase_revenue: value };
              emit(u, sess, 'purchase', t + 1, [['currency', 'USD'], ['value', value], ['transaction_id', id]], ec, cartItems);
              if (!u.internal && r() < 0.3) returns.push({ user: u, at: startUtc + rint(18, 55) * DAY }); // comes back to buy again
              if (r() < 0.04) emit(u, sess, 'purchase', t + 3, [['currency', 'USD'], ['value', value], ['transaction_id', id]], { transaction_id: id, purchase_revenue: value }, cartItems); // thank-you page reload
            }
          }
        }
      }
      if (toWholesale) {
        if (landing !== 'wholesale') { t += rint(10, 90); page(sess, 'wholesale'); emit(u, sess, 'page_view', t); }
        var formRate = ch.utm === 'nonbrand_broad' ? 0.42 : ch.utm === 'wholesale_cafes' ? 0.3 : 0.25;
        if (r() < formRate) {
          t += rint(30, 240); emit(u, sess, 'generate_lead', t, [['form_id', 'wholesale_enquiry']]);
          makeLead(u, sess, t * 1000, ch.leadQ || 0.25, ch);
        }
      }
      if (r() < 0.3) { t += rint(20, 200); page(sess, 'blog'); emit(u, sess, 'page_view', t); }
      if (r() < 0.12) { t += rint(5, 40); page(sess, 'home'); emit(u, sess, 'page_view', t); }
    }

    var FIRST = ['alex', 'sam', 'jo', 'maria', 'li', 'omar', 'nina', 'theo', 'ana', 'ben', 'kim', 'raj', 'eva', 'leo', 'mia'];
    var BIZ = ['bean', 'brew', 'cup', 'roast', 'corner', 'daily', 'harbor', 'maple', 'union', 'little', 'north', 'third'];
    function makeLead(u, sess, ms, quality, ch) {
      var biz = BIZ[rint(0, BIZ.length - 1)] + BIZ[rint(0, BIZ.length - 1)] + rint(1, 99);
      var email = FIRST[rint(0, FIRST.length - 1)] + '@' + biz + (ch.utm === 'nonbrand_broad' && r() < 0.5 ? '.gmail-style.example' : '.cafe');
      var row = { lead_id: 'L' + (leadId++), email: email, company: biz.replace(/\d+/, '') + ' cafe', created_at: isoTs(ms + rint(2, 20) * 1000),
        lead_source: 'website', utm_source: sess.src === '(direct)' ? null : sess.src, utm_medium: sess.med === '(none)' ? null : sess.med,
        utm_campaign: sess.camp || null, gclid: sess.gclid || null, ga_client_id: r() < 0.86 ? u.id : null };
      leads.push(row);
      if (r() < 0.07) leads.push(Object.assign({}, row, { lead_id: 'L' + (leadId++), created_at: isoTs(ms + rint(25, 120) * 1000) })); // webhook retry
      if (r() < quality) makeOpps(row.lead_id, ms);
    }
    function makeOpps(lid, ms) {
      var n = r() < 0.14 ? 2 : 1;
      for (var k = 0; k < n; k++) {
        var created = ms + rint(4, 18) * DAY + k * rint(20, 40) * DAY;
        if (created > END + DAY) continue;
        var closeAt = created + rint(14, 50) * DAY, stage = pick([['closed_won', 36], ['closed_lost', 34], ['open', 30]]);
        if (closeAt > END + DAY) stage = 'open';
        opps.push({ opp_id: 'O' + (oppId++), lead_id: lid, created_at: isoTs(created), stage: stage, amount: rint(8, 60) * 250,
          closed_at: stage === 'open' ? null : isoTs(closeAt) });
      }
    }

    // ---- day loop ----
    for (var d = START; d <= END; d += DAY) {
      var wd = new Date(d).getUTCDay(), weekend = wd === 0 || wd === 6;
      CAMPAIGNS.forEach(function (c) {
        var live = !c.from || d >= c.from, paused = c.weekdays && (weekend || (d >= Date.UTC(2026, 9, 12) && d <= Date.UTC(2026, 9, 14)));
        var budget = live && !paused ? c.daily * (0.82 + r() * 0.36) * (c.utm === 'nonbrand_coffee' && d >= Date.UTC(2026, 10, 1) ? 1.1 : 1) : 0;
        var clicks = budget ? Math.max(0, Math.round(budget / (c.cpc * (0.85 + r() * 0.3)))) : 0;
        var impr = budget ? Math.round(clicks / (c.ctr * (0.85 + r() * 0.3))) + rint(0, 40) : 0;
        var conv = clicks ? Math.round(clicks * (c.medium === 'cpc' ? 0.06 : 0.03) * (c.buy + c.lead * 2) * (0.7 + r() * 0.6) * 10) / 10 : 0;
        spend.push({ date: isoDay(d), platform: c.platform, campaign_name: c.name, impressions: impr, clicks: clicks, spend: Math.round(budget * 100) / 100,
          platform_conversions: conv, platform_conversion_value: Math.round(conv * 31 * 100) / 100 });
        var sessions = Math.round(clicks * (0.8 + r() * 0.1));
        for (var s = 0; s < sessions; s++) session(c, d);
      });
      ORGANIC.forEach(function (o) {
        var n = o.perDay ? Math.round(o.perDay * (weekend ? 0.8 : 1) * (0.7 + r() * 0.6)) : 0;
        if (o.medium === 'email' && (wd === 4) ) n = rint(35, 55); // Thursday newsletter
        for (var s = 0; s < n; s++) session(o, d, { emailCampaign: 'newsletter_' + isoDay(d).slice(5, 7) + isoDay(d).slice(8) });
      });
      if (r() < 0.25) session(ORGANIC[1], d, { collide: true }); // two users can share a ga_session_id
      var due = returns.filter(function (x) { return x.at >= d && x.at < d + DAY; });
      due.forEach(function (x) { session(pick([[ORGANIC[1], 2], [ORGANIC[2], 2], [CAMPAIGNS[4], 1]]), d, { user: x.user, landing: 'product', buy: 4 }); });
    }
    // internal team: test orders from the office
    for (var k = 0; k < 3; k++) { var iu = newUser(ORGANIC[1], START); iu.internal = true; iu.country = 'United States'; iu.device = 'desktop';
      for (var j = 0; j < 4; j++) session({ source: '(direct)', medium: '(none)', buy: 6 }, START + rint(2, 88) * DAY, { user: iu, landing: 'product' }); }
    // a scraper bot
    var bot = newUser(ORGANIC[1], Date.UTC(2026, 9, 21)); bot.bot = true; bot.device = 'desktop';
    session(ORGANIC[1], Date.UTC(2026, 9, 21), { user: bot, bot: true });

    // trade-show leads with no web trail
    for (var tsl = 0; tsl < 36; tsl++) {
      var tms = Date.UTC(2026, 9, 8, 15) + rint(0, 2) * DAY + rint(0, 8 * 3600) * 1000;
      var b2 = BIZ[rint(0, 11)] + BIZ[rint(0, 11)];
      leads.push({ lead_id: 'L' + (leadId++), email: FIRST[rint(0, 14)] + '@' + b2 + '.cafe', company: b2 + ' cafe', created_at: isoTs(tms), lead_source: 'trade_show',
        utm_source: null, utm_medium: null, utm_campaign: null, gclid: null, ga_client_id: null });
      if (r() < 0.4) makeOpps('L' + (leadId - 1), tms);
    }
    // test leads from QA
    ['test@brewlab.example', 'qa+1@example.com', 'qa+2@example.com', 'test.test@test.com', 'asdf@asdf.com', 'qa+3@example.com'].forEach(function (e, i) {
      leads.push({ lead_id: 'L' + (leadId++), email: e, company: 'Test', created_at: isoTs(START + (10 + i * 13) * DAY + 50000000), lead_source: 'website',
        utm_source: 'google', utm_medium: 'cpc', utm_campaign: 'nonbrand_coffee', gclid: null, ga_client_id: null });
    });

    events.sort(function (a, b) { return a._t - b._t; });
    // GA4 export tables: daily rows, plus intraday rows for the last two days that were not cleaned up (events_* wildcard sees both)
    var out = [];
    events.forEach(function (e) {
      delete e._t; e._table_suffix = e.event_date; out.push(e);
      if (e.event_date >= '20261129') out.push(Object.assign({}, e, { _table_suffix: 'intraday_' + e.event_date }));
    });
    leads.sort(function (a, b) { return a.created_at < b.created_at ? -1 : 1; });
    return { events: out, ad_spend: spend, crm_leads: leads, crm_opportunities: opps };
  }

  var PARAM = 'STRUCT(key VARCHAR, value STRUCT(string_value VARCHAR, int_value BIGINT, double_value DOUBLE))[]';
  var ITEM = 'STRUCT(item_id VARCHAR, item_name VARCHAR, item_category VARCHAR, price DOUBLE, quantity BIGINT)[]';
  var TYPES = {
    events: { event_date: 'VARCHAR', event_timestamp: 'BIGINT', event_name: 'VARCHAR', user_pseudo_id: 'VARCHAR', event_params: PARAM,
      device: 'STRUCT(category VARCHAR)', geo: 'STRUCT(country VARCHAR)', traffic_source: 'STRUCT(source VARCHAR, medium VARCHAR, name VARCHAR)',
      ecommerce: 'STRUCT(transaction_id VARCHAR, purchase_revenue DOUBLE)', items: ITEM, _table_suffix: 'VARCHAR' },
    ad_spend: { date: 'DATE', platform: 'VARCHAR', campaign_name: 'VARCHAR', impressions: 'BIGINT', clicks: 'BIGINT', spend: 'DOUBLE', platform_conversions: 'DOUBLE', platform_conversion_value: 'DOUBLE' },
    crm_leads: { lead_id: 'VARCHAR', email: 'VARCHAR', company: 'VARCHAR', created_at: 'TIMESTAMP', lead_source: 'VARCHAR', utm_source: 'VARCHAR', utm_medium: 'VARCHAR', utm_campaign: 'VARCHAR', gclid: 'VARCHAR', ga_client_id: 'VARCHAR' },
    crm_opportunities: { opp_id: 'VARCHAR', lead_id: 'VARCHAR', created_at: 'TIMESTAMP', stage: 'VARCHAR', amount: 'DOUBLE', closed_at: 'TIMESTAMP' }
  };
  // BigQuery-flavoured helpers so GA4 snippets run unchanged where possible
  var MACROS = [
    'CREATE MACRO safe_divide(a, b) AS a / NULLIF(b, 0)',
    'CREATE MACRO timestamp_micros(x) AS make_timestamp(x)',
    "CREATE MACRO format_date(f, d) AS strftime(d, f)",
    "CREATE MACRO parse_date(f, s) AS strptime(s, f)::DATE",
    'CREATE MACRO regexp_contains(s, re) AS regexp_matches(s, re)',
    'CREATE MACRO logical_or(x) AS bool_or(x)',
    'CREATE MACRO logical_and(x) AS bool_and(x)'
  ];
  // Flat CSV files + SQL that rebuilds the nested GA4 columns. CSV keeps the browser engine free of extension downloads.
  function csvVal(v) { if (v == null) return ''; if (typeof v === 'number') return String(v); return '"' + String(v).replace(/"/g, '""') + '"'; }
  function csv(cols, rows) { return cols.join(',') + '\n' + rows.map(function (r) { return r.map(csvVal).join(','); }).join('\n') + '\n'; }
  function loadPlan(data) {
    var ev = [], pr = [], it = [];
    data.events.forEach(function (e, i) {
      var ec = e.ecommerce || {}, ts = e.traffic_source || {};
      ev.push([i, e.event_date, e.event_timestamp, e.event_name, e.user_pseudo_id, e.device.category, e.geo.country, ts.source, ts.medium, ts.name, ec.transaction_id, ec.purchase_revenue, e._table_suffix]);
      e.event_params.forEach(function (p, k) { pr.push([i, k, p.key, p.value.string_value, p.value.int_value, p.value.double_value]); });
      e.items.forEach(function (x, k) { it.push([i, k, x.item_id, x.item_name, x.item_category, x.price, x.quantity]); });
    });
    var flat = {
      ev: { cols: ['eid', 'event_date', 'event_timestamp', 'event_name', 'user_pseudo_id', 'device_category', 'geo_country', 'ts_source', 'ts_medium', 'ts_name', 'transaction_id', 'purchase_revenue', 'table_suffix'],
            types: ['BIGINT', 'VARCHAR', 'BIGINT', 'VARCHAR', 'VARCHAR', 'VARCHAR', 'VARCHAR', 'VARCHAR', 'VARCHAR', 'VARCHAR', 'VARCHAR', 'DOUBLE', 'VARCHAR'], rows: ev },
      ep: { cols: ['eid', 'ord', 'key', 'string_value', 'int_value', 'double_value'], types: ['BIGINT', 'INTEGER', 'VARCHAR', 'VARCHAR', 'BIGINT', 'DOUBLE'], rows: pr },
      ei: { cols: ['eid', 'ord', 'item_id', 'item_name', 'item_category', 'price', 'quantity'], types: ['BIGINT', 'INTEGER', 'VARCHAR', 'VARCHAR', 'VARCHAR', 'DOUBLE', 'BIGINT'], rows: it }
    };
    ['ad_spend', 'crm_leads', 'crm_opportunities'].forEach(function (t) {
      var cols = Object.keys(TYPES[t]);
      flat[t] = { cols: cols, types: cols.map(function (c) { return TYPES[t][c]; }), rows: data[t].map(function (r) { return cols.map(function (c) { return r[c]; }); }) };
    });
    var files = [], sql = MACROS.slice();
    Object.keys(flat).forEach(function (t) {
      var f = flat[t], name = t + '.csv';
      files.push({ name: name, text: csv(f.cols, f.rows) });
      var cols = f.cols.map(function (c, i) { return "'" + c + "': '" + f.types[i] + "'"; }).join(', ');
      sql.push('CREATE ' + (/^e[vpi]$/.test(t) ? 'TEMP ' : '') + 'TABLE ' + (/^e[vpi]$/.test(t) ? 'stg_' + t : t) + " AS SELECT * FROM read_csv('" + name + "', header = true, allow_quoted_nulls = false, columns = {" + cols + '})');
    });
    sql.push("CREATE TABLE events AS\n" +
      "SELECT e.event_date, e.event_timestamp, e.event_name, e.user_pseudo_id,\n" +
      "  COALESCE(p.params, []) AS event_params,\n" +
      "  {'category': e.device_category} AS device, {'country': e.geo_country} AS geo,\n" +
      "  {'source': e.ts_source, 'medium': e.ts_medium, 'name': e.ts_name} AS traffic_source,\n" +
      "  CASE WHEN e.transaction_id IS NULL THEN NULL ELSE {'transaction_id': e.transaction_id, 'purchase_revenue': e.purchase_revenue} END AS ecommerce,\n" +
      "  COALESCE(i.items, []) AS items, e.table_suffix AS _table_suffix\n" +
      "FROM stg_ev e\n" +
      "LEFT JOIN (SELECT eid, list({'key': key, 'value': {'string_value': string_value, 'int_value': int_value, 'double_value': double_value}} ORDER BY ord) AS params FROM stg_ep GROUP BY eid) p ON p.eid = e.eid\n" +
      "LEFT JOIN (SELECT eid, list({'item_id': item_id, 'item_name': item_name, 'item_category': item_category, 'price': price, 'quantity': quantity} ORDER BY ord) AS items FROM stg_ei GROUP BY eid) i ON i.eid = e.eid\n" +
      "ORDER BY e.eid");
    sql.push('DROP TABLE stg_ev', 'DROP TABLE stg_ep', 'DROP TABLE stg_ei');
    return { files: files, sql: sql };
  }

  var SCHEMA = [
    { name: 'events', note: 'GA4 BigQuery export shape, like the events_* wildcard. One row per event. Times are UTC; event_date is in the property time zone (New York).', cols: [
      ['event_date', 'STRING', 'YYYYMMDD, property time zone'], ['event_timestamp', 'INT64', 'microseconds since epoch, UTC'], ['event_name', 'STRING', 'session_start, page_view, view_item, add_to_cart, begin_checkout, purchase, generate_lead'],
      ['user_pseudo_id', 'STRING', 'browser/device id'], ['event_params', 'ARRAY<STRUCT<key, value STRUCT<string_value, int_value, double_value>>>', 'ga_session_id, page_location, page_title, source, medium, campaign, gclid, value, transaction_id, traffic_type…'],
      ['device.category', 'STRING', ''], ['geo.country', 'STRING', ''], ['traffic_source', 'STRUCT<source, medium, name>', 'user’s FIRST touch, not the session’s'],
      ['ecommerce', 'STRUCT<transaction_id, purchase_revenue>', 'purchase events only'], ['items', 'ARRAY<STRUCT<item_id, item_name, item_category, price, quantity>>', ''],
      ['_table_suffix', 'STRING', 'what BigQuery’s _TABLE_SUFFIX returns: 20261101 … and intraday_20261130']] },
    { name: 'ad_spend', note: 'Daily platform export. Dates in the ad account time zone (New York).', cols: [
      ['date', 'DATE', ''], ['platform', 'STRING', 'google_ads, meta, linkedin'], ['campaign_name', 'STRING', 'as named in the platform'],
      ['impressions', 'INT64', ''], ['clicks', 'INT64', ''], ['spend', 'FLOAT64', 'USD'], ['platform_conversions', 'FLOAT64', 'platform-attributed'], ['platform_conversion_value', 'FLOAT64', 'platform-attributed']] },
    { name: 'crm_leads', note: 'Wholesale enquiries, written by a form webhook. created_at is UTC.', cols: [
      ['lead_id', 'STRING', ''], ['email', 'STRING', ''], ['company', 'STRING', ''], ['created_at', 'TIMESTAMP', 'UTC'], ['lead_source', 'STRING', 'website, trade_show'],
      ['utm_source', 'STRING', ''], ['utm_medium', 'STRING', ''], ['utm_campaign', 'STRING', ''], ['gclid', 'STRING', ''], ['ga_client_id', 'STRING', '= events.user_pseudo_id when the hidden field worked']] },
    { name: 'crm_opportunities', note: 'Sales opportunities. A lead can have more than one.', cols: [
      ['opp_id', 'STRING', ''], ['lead_id', 'STRING', '→ crm_leads'], ['created_at', 'TIMESTAMP', 'UTC'], ['stage', 'STRING', 'open, closed_won, closed_lost'], ['amount', 'FLOAT64', 'USD, first-year value'], ['closed_at', 'TIMESTAMP', 'NULL while open']] }
  ];

  // BigQuery lets you alias UNNEST like a table (UNNEST(event_params) AS p … p.key) or skip the alias (… WHERE key = 'x').
  // The browser DuckDB needs UNNEST(x) AS t(p). This rewrites UNNEST in FROM/JOIN position only; strings and comments are left alone.
  var NOT_ALIAS = /^(where|on|join|left|right|inner|cross|full|outer|natural|group|order|limit|union|having|qualify|window|with|using|and|or|except|intersect|select|from|as)$/i;
  function bqUnnest(sql) {
    var out = '', i = 0, n = sql.length, depth = 0, clause = [''], k = 0;
    function wordAt(j) { var m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(sql.slice(j)); return m ? m[0] : ''; }
    function skipWs(j) { while (j < n && /\s/.test(sql[j])) j++; return j; }
    while (i < n) {
      var ch = sql[i];
      if (ch === "'" || ch === '"' || ch === '`') { var q = ch, j = i + 1; while (j < n && (sql[j] !== q || sql[j + 1] === q)) { j += sql[j] === q ? 2 : 1; } out += sql.slice(i, j + 1); i = j + 1; continue; }
      if (ch === '-' && sql[i + 1] === '-') { var e = sql.indexOf('\n', i); e = e < 0 ? n : e; out += sql.slice(i, e); i = e; continue; }
      if (ch === '/' && sql[i + 1] === '*') { var e2 = sql.indexOf('*/', i + 2); e2 = e2 < 0 ? n : e2 + 2; out += sql.slice(i, e2); i = e2; continue; }
      if (ch === '(') { depth++; clause[depth] = ''; out += ch; i++; continue; }
      if (ch === ')') { depth = Math.max(0, depth - 1); out += ch; i++; continue; }
      if (/[A-Za-z_]/.test(ch) && (i === 0 || !/[A-Za-z0-9_.]/.test(sql[i - 1]))) {
        var w = wordAt(i), lw = w.toLowerCase();
        if (lw === 'select') clause[depth] = 'select';
        else if (lw === 'from' || lw === 'join') clause[depth] = 'from';
        else if (/^(where|group|order|having|qualify|limit|window|on|using)$/.test(lw)) clause[depth] = 'other';
        if (lw === 'unnest' && clause[depth] === 'from' && sql[skipWs(i + w.length)] === '(') {
          var open = skipWs(i + w.length), d = 0, c = open;
          for (; c < n; c++) { if (sql[c] === '(') d++; else if (sql[c] === ')') { d--; if (d === 0) break; } }
          var expr = sql.slice(open + 1, c), after = skipWs(c + 1), j2 = after, alias = wordAt(j2);
          if (alias.toLowerCase() === 'as') { j2 = skipWs(j2 + 2); alias = wordAt(j2); }
          var tail = skipWs(j2 + alias.length);
          if (alias && !NOT_ALIAS.test(alias) && sql[tail] !== '(') { out += 'UNNEST(' + expr + ') AS __u' + (k++) + '(' + alias + ')'; i = j2 + alias.length; continue; }
          if (!alias || NOT_ALIAS.test(alias)) { out += '(SELECT UNNEST(__x' + k + ') FROM UNNEST(' + expr + ') AS __t' + k + '(__x' + k + '))'; k++; i = c + 1; continue; }
        }
        out += w; i += w.length; continue;
      }
      out += ch; i++;
    }
    return out;
  }

  var api = { generate: generate, loadPlan: loadPlan, SCHEMA: SCHEMA, MACROS: MACROS, bqUnnest: bqUnnest };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MARTECH = api;
})(this);
