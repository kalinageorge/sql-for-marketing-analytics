/* SQL for Martech: three modules.
   Module 1 refreshes the functions marketing analysts use most, one short lesson at a time.
   Module 2 practises common everyday tasks, each with a step-by-step plan.
   Module 3 covers real-life edge cases and ends with a timed capstone.
   sol = reference answer. It runs in DuckDB with BigQuery-style helpers (see data.js). */
(function (root) {
  var NOV = "_table_suffix BETWEEN '20261101' AND '20261130'";
  var CLEAN_LEADS = "SELECT *\n  FROM crm_leads\n  WHERE created_at >= '2026-11-01' AND created_at < '2026-12-01'\n    AND email NOT LIKE '%example.com'\n    AND email NOT LIKE '%test%'\n    AND email NOT LIKE '%asdf%'\n  QUALIFY ROW_NUMBER() OVER (PARTITION BY LOWER(email) ORDER BY created_at) = 1";

  // ------------------------------------------------------------------ Module 1
  var M1 = { id: 'm1', n: 1, title: 'Refresh the essentials', level: 'Beginner',
    intro: 'Nine short lessons on the functions you use in almost every marketing query. Each lesson explains one idea, shows a working example you can run and edit, then gives you one or two small exercises. If a topic feels easy, skip straight to its exercise.',
    units: [
      { id: 'u1', title: 'Read a table: SELECT, WHERE, ORDER BY, LIMIT',
        explain: [
          '<code>SELECT</code> picks the columns, <code>FROM</code> names the table.',
          '<code>WHERE</code> keeps the rows that match. Combine conditions with <code>AND</code> and <code>OR</code>.',
          'For date ranges, use <code>&gt;=</code> the first day and <code>&lt;</code> the day after the last. This also works when the column holds times.',
          '<code>ORDER BY … DESC</code> sorts from high to low. <code>LIMIT 5</code> keeps the first five rows.'],
        example: "SELECT date, campaign_name, spend, clicks\nFROM ad_spend\nWHERE platform = 'meta'\n  AND date >= '2026-11-01' AND date < '2026-11-08'\nORDER BY date, campaign_name;",
        ex: [
          { id: '1.1', title: 'Best days for brand search', ordered: true,
            task: 'Return the 5 November days with the highest spend on the <code>Brand_Search</code> campaign: <code>date</code>, <code>spend</code>, <code>clicks</code>. Highest spend first.',
            hints: ['You need two conditions in WHERE: the campaign name and the November date range.', 'Finish with <code>ORDER BY spend DESC LIMIT 5</code>.'],
            sol: "SELECT date, spend, clicks\nFROM ad_spend\nWHERE campaign_name = 'Brand_Search'\n  AND date >= '2026-11-01' AND date < '2026-12-01'\nORDER BY spend DESC\nLIMIT 5;",
            tip: 'Text comparisons are case-sensitive here and in BigQuery: <code>\'brand_search\'</code> finds nothing in <code>ad_spend</code>.',
            note: 'Filter dates with >= first day AND < day after. ORDER BY … DESC LIMIT n for a top list.' }
        ] },
      { id: 'u2', title: 'Totals: SUM, COUNT, AVG and GROUP BY',
        explain: [
          'Aggregate functions turn many rows into one value: <code>SUM</code>, <code>COUNT</code>, <code>AVG</code>, <code>MIN</code>, <code>MAX</code>.',
          '<code>GROUP BY platform</code> gives one row per platform. Every column in SELECT that is not inside an aggregate must be in GROUP BY.',
          '<code>COUNT(*)</code> counts rows. <code>COUNT(DISTINCT user_pseudo_id)</code> counts unique users.',
          '<code>ROUND(x, 2)</code> rounds to 2 decimal places.'],
        example: "SELECT platform,\n       ROUND(SUM(spend), 2) AS spend,\n       SUM(clicks) AS clicks,\n       COUNT(*) AS days\nFROM ad_spend\nGROUP BY platform;",
        ex: [
          { id: '1.2', title: 'Spend by platform', ordered: true,
            task: 'For November, return each <code>platform</code> with total <code>spend</code> (2 dp) and total <code>clicks</code>. Highest spend first.',
            hints: ['Filter November in WHERE, then GROUP BY platform.', '<code>ROUND(SUM(spend), 2) AS spend</code>, then <code>ORDER BY spend DESC</code>.'],
            sol: "SELECT platform,\n       ROUND(SUM(spend), 2) AS spend,\n       SUM(clicks) AS clicks\nFROM ad_spend\nWHERE date >= '2026-11-01' AND date < '2026-12-01'\nGROUP BY platform\nORDER BY spend DESC;",
            note: 'One row per group: GROUP BY every column that sits outside an aggregate.' },
          { id: '1.3', title: 'Buyers and purchases', ordered: false,
            task: 'How many distinct users bought something in November, and how many <code>purchase</code> events were there? One row: <code>buyers</code>, <code>purchase_events</code>. Filter November with <code>_table_suffix BETWEEN \'20261101\' AND \'20261130\'</code> (lesson 9 explains why).',
            hints: ['Filter the table to purchase events in November first.', '<code>COUNT(DISTINCT user_pseudo_id)</code> and <code>COUNT(*)</code> in the same SELECT.'],
            sol: "SELECT COUNT(DISTINCT user_pseudo_id) AS buyers,\n       COUNT(*) AS purchase_events\nFROM events\nWHERE " + NOV + "\n  AND event_name = 'purchase';",
            tip: 'Purchase events outnumber buyers for two reasons: some people order twice, and some orders were sent twice. Module 3 deals with the second.',
            note: 'COUNT(*) counts rows; COUNT(DISTINCT x) counts unique values.' }
        ] },
      { id: 'u3', title: 'Ratios without errors: ROUND, NULLIF, SAFE_DIVIDE',
        explain: [
          'The core ratios: CTR = clicks ÷ impressions, CPC = spend ÷ clicks, CPA = spend ÷ conversions, ROAS = revenue ÷ spend.',
          'Dividing by zero breaks a query or returns errors. <code>NULLIF(clicks, 0)</code> turns a zero into NULL, and anything divided by NULL is NULL.',
          '<code>SAFE_DIVIDE(spend, clicks)</code> does the same in one step (BigQuery, and here).',
          'For a total, divide the sums: <code>SUM(spend) / SUM(clicks)</code>. Averaging daily ratios gives quiet days too much weight.'],
        example: "SELECT platform,\n       ROUND(100 * SUM(clicks) / NULLIF(SUM(impressions), 0), 2) AS ctr_pct,\n       ROUND(SAFE_DIVIDE(SUM(spend), SUM(clicks)), 2) AS cpc\nFROM ad_spend\nGROUP BY platform;",
        ex: [
          { id: '1.4', title: 'Daily CPC with paused days', ordered: true,
            task: 'LinkedIn’s <code>Wholesale_Cafes</code> campaign is paused at weekends. For 1 to 7 November, return <code>date</code>, <code>spend</code>, <code>clicks</code> and <code>cpc</code> (2 dp). Days with no clicks show NULL for cpc. Oldest date first.',
            hints: ['<code>BETWEEN \'2026-11-01\' AND \'2026-11-07\'</code> includes both ends, which is fine for a DATE column.', '<code>ROUND(spend / NULLIF(clicks, 0), 2) AS cpc</code>'],
            sol: "SELECT date, spend, clicks,\n       ROUND(spend / NULLIF(clicks, 0), 2) AS cpc\nFROM ad_spend\nWHERE campaign_name = 'Wholesale_Cafes'\n  AND date BETWEEN '2026-11-01' AND '2026-11-07'\nORDER BY date;",
            tip: 'Show NULL for a ratio with no base. A 0 would suggest the clicks were free.',
            note: 'Guard every denominator: x / NULLIF(y, 0) or SAFE_DIVIDE(x, y).' }
        ] },
      { id: 'u4', title: 'Labels and blanks: CASE WHEN, COALESCE, LOWER',
        explain: [
          '<code>CASE WHEN condition THEN value … ELSE value END</code> builds a new label row by row. The first true condition wins.',
          '<code>COALESCE(a, b)</code> returns the first value that is not NULL. Use it to label blanks: <code>COALESCE(utm_source, \'(none)\')</code>.',
          '<code>LOWER()</code> makes text lower-case, so <code>Google</code> and <code>google</code> group together.',
          'You can GROUP BY a CASE or COALESCE result: write <code>GROUP BY 1</code> to group by the first column.'],
        example: "SELECT lead_id,\n       COALESCE(utm_source, '(none)') AS source,\n       CASE WHEN lead_source = 'trade_show' THEN 'offline' ELSE 'online' END AS kind\nFROM crm_leads\nLIMIT 10;",
        ex: [
          { id: '1.5', title: 'Leads by source', ordered: true,
            task: 'Count all leads in <code>crm_leads</code> by source. Lower-case <code>utm_source</code> and label missing values <code>(none)</code>. Return <code>source</code> and <code>leads</code>, most leads first, then by source.',
            hints: ['Wrap one inside the other: <code>COALESCE(LOWER(utm_source), \'(none)\')</code>.', '<code>GROUP BY 1 ORDER BY leads DESC, source</code>'],
            sol: "SELECT COALESCE(LOWER(utm_source), '(none)') AS source,\n       COUNT(*) AS leads\nFROM crm_leads\nGROUP BY 1\nORDER BY leads DESC, source;",
            tip: 'Try it without <code>LOWER</code>: a second, smaller “Google” row appears from links someone tagged by hand.',
            note: 'COALESCE(LOWER(col), \'(none)\') to clean a label before grouping.' },
          { id: '1.6', title: 'Deal size buckets', ordered: false,
            task: 'Bucket every opportunity by <code>amount</code>: <code>small</code> under 5,000, <code>medium</code> from 5,000 to 9,999, <code>large</code> 10,000 and up. Return <code>size</code>, <code>opps</code> and <code>total_amount</code>.',
            hints: ['Write the CASE from the smallest bucket up: the first true condition wins.', '<code>CASE WHEN amount &lt; 5000 THEN \'small\' WHEN amount &lt; 10000 THEN \'medium\' ELSE \'large\' END</code>'],
            sol: "SELECT CASE WHEN amount < 5000 THEN 'small'\n            WHEN amount < 10000 THEN 'medium'\n            ELSE 'large' END AS size,\n       COUNT(*) AS opps,\n       SUM(amount) AS total_amount\nFROM crm_opportunities\nGROUP BY 1;",
            note: 'CASE WHEN buckets: order the conditions so the first match is the right one.' }
        ] },
      { id: 'u5', title: 'Dates: DATE_TRUNC, DATE_DIFF, PARSE_DATE',
        explain: [
          '<code>DATE_TRUNC(\'week\', date)</code> moves a date to the Monday of its week; <code>\'month\'</code> to the 1st of its month. Group by the result to get weekly or monthly totals.',
          '<code>DATE_DIFF(\'day\', start, end)</code> counts days from start to end. BigQuery writes it <code>DATE_DIFF(end, start, DAY)</code>.',
          'GA4’s <code>event_date</code> is text like <code>20261103</code>. <code>PARSE_DATE(\'%Y%m%d\', event_date)</code> turns it into a date.',
          'Name a truncated date with AS, for example <code>AS week_start</code>. Some words such as week and month are reserved, so pick a longer name.'],
        example: "SELECT DATE_TRUNC('month', date) AS month_start,\n       ROUND(SUM(spend), 2) AS spend\nFROM ad_spend\nGROUP BY 1\nORDER BY 1;",
        ex: [
          { id: '1.7', title: 'Weekly spend', ordered: true,
            task: 'Total spend per week across all platforms and all dates: <code>week_start</code> (Monday) and <code>spend</code> (2 dp). Oldest week first.',
            hints: ['<code>DATE_TRUNC(\'week\', date) AS week_start</code>', 'GROUP BY 1 and ORDER BY 1.'],
            sol: "SELECT DATE_TRUNC('week', date) AS week_start,\n       ROUND(SUM(spend), 2) AS spend\nFROM ad_spend\nGROUP BY 1\nORDER BY 1;",
            tip: 'The first and last weeks are partial (the data starts on a Tuesday and ends on a Monday). Label partial periods in a report.',
            note: 'DATE_TRUNC(\'week\' | \'month\', d) then GROUP BY 1 for period totals.' },
          { id: '1.8', title: 'Leads per month', ordered: true,
            task: 'Count leads per month of <code>created_at</code>: <code>month_start</code> and <code>leads</code>, oldest first.',
            hints: ['<code>created_at</code> is a timestamp. DATE_TRUNC works on timestamps too.', '<code>DATE_TRUNC(\'month\', created_at) AS month_start</code>'],
            sol: "SELECT DATE_TRUNC('month', created_at) AS month_start,\n       COUNT(*) AS leads\nFROM crm_leads\nGROUP BY 1\nORDER BY 1;",
            note: 'DATE_TRUNC works on DATE and TIMESTAMP columns.' }
        ] },
      { id: 'u6', title: 'Joins: INNER JOIN and LEFT JOIN',
        explain: [
          '<code>JOIN … ON a.key = b.key</code> (an inner join) keeps rows that match on both sides.',
          '<code>LEFT JOIN</code> keeps every row from the left table. Where nothing matches, the right-side columns are NULL.',
          'To find rows with no match, LEFT JOIN and keep <code>WHERE right_table.key IS NULL</code>.',
          'Give tables short aliases (<code>crm_leads l</code>) and prefix columns with them when both tables have the same column name.'],
        example: "SELECT l.lead_id, l.utm_campaign, o.opp_id, o.stage\nFROM crm_leads l\nLEFT JOIN crm_opportunities o ON o.lead_id = l.lead_id\nLIMIT 10;",
        ex: [
          { id: '1.9', title: 'Won deals and their campaign', ordered: true,
            task: 'For every <code>closed_won</code> opportunity, return <code>opp_id</code>, <code>amount</code>, the lead’s <code>utm_campaign</code>, and <code>days_to_opp</code>: days from the lead’s <code>created_at</code> to the opportunity’s <code>created_at</code>. Order by opp_id.',
            hints: ['Join opportunities to leads on <code>lead_id</code>. Both tables have <code>created_at</code>, so prefix it.', '<code>DATE_DIFF(\'day\', l.created_at, o.created_at) AS days_to_opp</code>'],
            sol: "SELECT o.opp_id, o.amount, l.utm_campaign,\n       DATE_DIFF('day', l.created_at, o.created_at) AS days_to_opp\nFROM crm_opportunities o\nJOIN crm_leads l ON l.lead_id = o.lead_id\nWHERE o.stage = 'closed_won'\nORDER BY o.opp_id;",
            note: 'Prefix shared column names with the table alias (l.created_at, o.created_at).' },
          { id: '1.10', title: 'Leads with no opportunity', ordered: false,
            task: 'How many leads have no opportunity at all? One row: <code>leads_without_opp</code>.',
            hints: ['Start from <code>crm_leads</code> and LEFT JOIN the opportunities.', 'Keep <code>WHERE o.opp_id IS NULL</code>, then count.'],
            sol: "SELECT COUNT(*) AS leads_without_opp\nFROM crm_leads l\nLEFT JOIN crm_opportunities o ON o.lead_id = l.lead_id\nWHERE o.opp_id IS NULL;",
            note: 'Anti-join: LEFT JOIN … WHERE right.key IS NULL.' }
        ] },
      { id: 'u7', title: 'Build in steps: WITH (CTEs)',
        explain: [
          '<code>WITH name AS (SELECT …)</code> saves a step under a name you can query like a table.',
          'Chain steps with commas: <code>WITH a AS (…), b AS (SELECT … FROM a)</code>.',
          'A common shape: step 1 gets one row per user, step 2 summarises those rows.',
          'Check each step on its own with <code>SELECT * FROM step LIMIT 10</code> before you build the next.'],
        example: "WITH per_platform AS (\n  SELECT platform, SUM(spend) AS spend\n  FROM ad_spend\n  GROUP BY platform\n)\nSELECT platform, ROUND(spend, 2) AS spend,\n       ROUND(100 * spend / (SELECT SUM(spend) FROM per_platform), 1) AS share_pct\nFROM per_platform\nORDER BY spend DESC;",
        ex: [
          { id: '1.11', title: 'Orders per buyer', ordered: false,
            task: 'For November: step 1, count each buyer’s distinct <code>ecommerce.transaction_id</code>s. Step 2, return one row with <code>buyers</code>, <code>avg_orders</code> (2 dp) and <code>max_orders</code>.',
            hints: ['Step 1: <code>SELECT user_pseudo_id, COUNT(DISTINCT ecommerce.transaction_id) AS orders … GROUP BY user_pseudo_id</code>', 'Step 2 reads from step 1: <code>COUNT(*)</code>, <code>ROUND(AVG(orders), 2)</code>, <code>MAX(orders)</code>.'],
            sol: "WITH per_buyer AS (\n  SELECT user_pseudo_id,\n         COUNT(DISTINCT ecommerce.transaction_id) AS orders\n  FROM events\n  WHERE " + NOV + "\n    AND event_name = 'purchase'\n  GROUP BY user_pseudo_id\n)\nSELECT COUNT(*) AS buyers,\n       ROUND(AVG(orders), 2) AS avg_orders,\n       MAX(orders) AS max_orders\nFROM per_buyer;",
            note: 'WITH step AS (…) to reach one row per user, then summarise.' }
        ] },
      { id: 'u8', title: 'Window functions: ROW_NUMBER, LAG, running totals',
        explain: [
          'A window function adds a value to each row and keeps all rows: <code>fn() OVER (PARTITION BY group ORDER BY sort)</code>.',
          '<code>ROW_NUMBER()</code> numbers rows 1, 2, 3 within each group. Keep <code>= 1</code> for the top row per group.',
          '<code>LAG(x)</code> reads the previous row’s value; <code>LEAD(x)</code> the next one.',
          '<code>SUM(x) OVER (ORDER BY date)</code> gives a running total.',
          'You can’t filter on a window result in the same query’s WHERE. Put it in a CTE and filter outside, or use <code>QUALIFY</code>.'],
        example: "WITH daily AS (\n  SELECT date, SUM(spend) AS spend\n  FROM ad_spend\n  GROUP BY date\n)\nSELECT date, ROUND(spend, 2) AS spend,\n       ROUND(SUM(spend) OVER (ORDER BY date), 2) AS running_spend\nFROM daily\nORDER BY date\nLIMIT 10;",
        ex: [
          { id: '1.12', title: 'Each campaign’s biggest day', ordered: true,
            task: 'For each <code>campaign_name</code>, return its single highest-spend day in November: <code>campaign_name</code>, <code>date</code>, <code>spend</code>. Order by campaign_name.',
            hints: ['<code>ROW_NUMBER() OVER (PARTITION BY campaign_name ORDER BY spend DESC) AS rn</code>', 'Put that in a CTE and keep <code>WHERE rn = 1</code>.'],
            sol: "WITH ranked AS (\n  SELECT campaign_name, date, spend,\n         ROW_NUMBER() OVER (PARTITION BY campaign_name ORDER BY spend DESC, date) AS rn\n  FROM ad_spend\n  WHERE date >= '2026-11-01' AND date < '2026-12-01'\n)\nSELECT campaign_name, date, spend\nFROM ranked\nWHERE rn = 1\nORDER BY campaign_name;",
            note: 'Top row per group: ROW_NUMBER() OVER (PARTITION BY g ORDER BY x DESC) = 1.' },
          { id: '1.13', title: 'Day-over-day spend', ordered: true,
            task: 'Total spend per day in November with the change from the previous day: <code>date</code>, <code>spend</code>, <code>change</code> (both 2 dp). The first day’s change is NULL. Oldest first.',
            hints: ['Sum spend per date in a CTE first.', '<code>spend - LAG(spend) OVER (ORDER BY date)</code>'],
            sol: "WITH daily AS (\n  SELECT date, SUM(spend) AS spend\n  FROM ad_spend\n  WHERE date >= '2026-11-01' AND date < '2026-12-01'\n  GROUP BY date\n)\nSELECT date,\n       ROUND(spend, 2) AS spend,\n       ROUND(spend - LAG(spend) OVER (ORDER BY date), 2) AS change\nFROM daily\nORDER BY date;",
            note: 'Change from the previous row: x - LAG(x) OVER (ORDER BY date).' }
        ] },
      { id: 'u9', title: 'GA4 data: event_params and _table_suffix',
        explain: [
          'GA4 stores one row per event. Details sit in <code>event_params</code>, a list of key and value pairs.',
          'Pull one parameter with a small subquery: <code>(SELECT p.value.string_value FROM UNNEST(event_params) AS p WHERE p.key = \'page_title\')</code>.',
          'Text parameters live in <code>string_value</code>, whole numbers such as <code>ga_session_id</code> in <code>int_value</code>.',
          'The export is one table per day. <code>_table_suffix</code> holds the day, and today’s unfinished tables appear as <code>intraday_20261130</code>. A range such as <code>BETWEEN \'20261101\' AND \'20261130\'</code> keeps the daily tables only.'],
        example: "SELECT event_name,\n       (SELECT p.value.string_value FROM UNNEST(event_params) AS p WHERE p.key = 'page_title') AS page_title,\n       (SELECT p.value.int_value FROM UNNEST(event_params) AS p WHERE p.key = 'ga_session_id') AS ga_session_id\nFROM events\nWHERE _table_suffix = '20261102'\nLIMIT 10;",
        ex: [
          { id: '1.14', title: 'Most viewed pages', ordered: true,
            task: 'The 5 page titles with the most <code>page_view</code> events in November: <code>page_title</code>, <code>page_views</code>. Most views first.',
            hints: ['Filter to page_view events in November, and pull <code>page_title</code> with the subquery from the lesson.', 'GROUP BY 1, ORDER BY page_views DESC, LIMIT 5.'],
            sol: "SELECT (SELECT p.value.string_value FROM UNNEST(event_params) AS p WHERE p.key = 'page_title') AS page_title,\n       COUNT(*) AS page_views\nFROM events\nWHERE " + NOV + "\n  AND event_name = 'page_view'\nGROUP BY 1\nORDER BY page_views DESC\nLIMIT 5;",
            note: 'One parameter: (SELECT p.value.string_value FROM UNNEST(event_params) AS p WHERE p.key = \'x\').' },
          { id: '1.15', title: 'Sessions and users', ordered: false,
            task: 'For November, count sessions (one <code>session_start</code> event per session) and distinct users. One row: <code>sessions</code>, <code>users</code>.',
            hints: ['Filter to <code>event_name = \'session_start\'</code> and the November suffix range.', '<code>COUNT(*)</code> and <code>COUNT(DISTINCT user_pseudo_id)</code>.'],
            sol: "SELECT COUNT(*) AS sessions,\n       COUNT(DISTINCT user_pseudo_id) AS users\nFROM events\nWHERE " + NOV + "\n  AND event_name = 'session_start';",
            tip: 'Run it again with <code>event_date BETWEEN \'20261101\' AND \'20261130\'</code>. Sessions go up because the intraday copies of 29 and 30 November count twice.',
            note: '_table_suffix BETWEEN \'yyyymmdd\' AND \'yyyymmdd\' skips intraday tables.' }
        ] }
    ] };

  // ------------------------------------------------------------------ Module 2
  var M2 = { id: 'm2', n: 2, title: 'Everyday tasks', level: 'Intermediate',
    intro: 'Seven requests you’ll get in a normal week. Each one has a short brief, a plan broken into steps, and two hints. Write the query one step at a time and run each step before adding the next.',
    ex: [
      { id: '2.1', title: 'Campaign KPI report', ordered: true,
        context: 'The paid media lead wants one table for the November review: each campaign with spend, volume and efficiency.',
        task: 'From <code>ad_spend</code> for November, one row per <code>platform</code> and <code>campaign_name</code>: <code>spend</code> (2 dp), <code>impressions</code>, <code>clicks</code>, <code>conversions</code> (sum of platform_conversions, 1 dp), <code>ctr_pct</code>, <code>cpc</code>, <code>cpa</code>, <code>roas</code> (platform_conversion_value ÷ spend), all 2 dp. Highest spend first.',
        steps: ['Filter <code>ad_spend</code> to November.', 'Group by platform and campaign_name; sum spend, impressions, clicks, conversions and conversion value.', 'Compute each ratio from the sums and guard each denominator with NULLIF.', 'Round, then sort by spend.'],
        hints: ['Every ratio is a ratio of totals: <code>SUM(spend) / NULLIF(SUM(clicks), 0)</code>.', 'CTR as a percentage: <code>100 * SUM(clicks) / NULLIF(SUM(impressions), 0)</code>.'],
        sol: "SELECT platform, campaign_name,\n       ROUND(SUM(spend), 2) AS spend,\n       SUM(impressions) AS impressions,\n       SUM(clicks) AS clicks,\n       ROUND(SUM(platform_conversions), 1) AS conversions,\n       ROUND(100 * SUM(clicks) / NULLIF(SUM(impressions), 0), 2) AS ctr_pct,\n       ROUND(SUM(spend) / NULLIF(SUM(clicks), 0), 2) AS cpc,\n       ROUND(SUM(spend) / NULLIF(SUM(platform_conversions), 0), 2) AS cpa,\n       ROUND(SUM(platform_conversion_value) / NULLIF(SUM(spend), 0), 2) AS roas\nFROM ad_spend\nWHERE date >= '2026-11-01' AND date < '2026-12-01'\nGROUP BY platform, campaign_name\nORDER BY spend DESC;",
        trap: { title: 'Adding up platform conversions', q: 'Your manager wants one “total conversions” number for November, so a colleague sums <code>platform_conversions</code> across Google, Meta and LinkedIn. What is wrong with that number?',
          a: 'Each platform counts conversions with its own attribution model and window, so one sale can be claimed by Google and Meta at the same time. The sum overstates real conversions. Use a single source for totals, such as GA4 purchases or CRM leads, and keep platform numbers for comparing campaigns within the same platform.' },
        note: 'KPI table: group, sum, then ratios of sums with NULLIF on every denominator.' },
      { id: '2.2', title: 'Week-over-week spend', ordered: true,
        context: 'Finance asks how spend moved week by week in November on each platform.',
        task: 'Weekly spend per platform, with the change from the previous week in %. Return <code>week_start</code>, <code>platform</code>, <code>spend</code> (2 dp) and <code>wow_pct</code> (1 dp) for the weeks starting 2 November or later. The change for 2 November compares with the week of 26 October. Order by platform, then week_start.',
        steps: ['Sum spend by <code>DATE_TRUNC(\'week\', date)</code> and platform over all dates.', 'Add the previous week’s spend with <code>LAG(spend) OVER (PARTITION BY platform ORDER BY week_start)</code>.', 'Compute the % change, guarding against a zero previous week.', 'Keep weeks from 2 November, after the LAG has run.'],
        hints: ['Filter to November after the window. Filtering first leaves 2 November with nothing to compare against.', '<code>100 * (spend - prev) / NULLIF(prev, 0)</code>'],
        sol: "WITH weekly AS (\n  SELECT DATE_TRUNC('week', date) AS week_start, platform, SUM(spend) AS spend\n  FROM ad_spend\n  GROUP BY 1, 2\n), with_prev AS (\n  SELECT week_start, platform, spend,\n         LAG(spend) OVER (PARTITION BY platform ORDER BY week_start) AS prev\n  FROM weekly\n)\nSELECT week_start, platform,\n       ROUND(spend, 2) AS spend,\n       ROUND(100 * (spend - prev) / NULLIF(prev, 0), 1) AS wow_pct\nFROM with_prev\nWHERE week_start >= '2026-11-02'\nORDER BY platform, week_start;",
        trap: { title: 'The partial last week', q: 'The last row for each platform (week of 30 November) shows a huge drop. Is spend falling?',
          a: 'The data ends on Monday 30 November, so that week holds one day of spend against seven. Leave incomplete periods out of a trend, or compare like with like, for example the first N days of each week.' },
        note: 'Period change: aggregate per period, LAG over the period, filter after the window.' },
      { id: '2.3', title: 'Ecommerce funnel', ordered: true,
        context: 'The ecommerce manager asks where November shoppers drop out.',
        task: 'For November, count distinct users who fired each step: <code>view_item</code>, <code>add_to_cart</code>, <code>begin_checkout</code>, <code>purchase</code>. Return <code>step</code> (1 to 4), <code>event_name</code>, <code>users</code>, <code>conv_from_prev_pct</code> and <code>dropoff_pct</code> (1 dp; NULL on step 1). Order by step.',
        steps: ['Get distinct user and event_name for the four events in November.', 'Make a small table that gives each event its step number (UNION ALL of four rows).', 'Count users per step with a LEFT JOIN from the step table, so a step with no users still shows.', 'Use <code>LAG(users) OVER (ORDER BY step)</code> for the conversion and drop-off.'],
        hints: ['<code>SELECT 1 AS step, \'view_item\' AS event_name UNION ALL SELECT 2, \'add_to_cart\' …</code>', 'Drop-off is <code>100 - conversion</code>.'],
        sol: "WITH ev AS (\n  SELECT DISTINCT user_pseudo_id, event_name\n  FROM events\n  WHERE " + NOV + "\n    AND event_name IN ('view_item', 'add_to_cart', 'begin_checkout', 'purchase')\n), steps AS (\n  SELECT 1 AS step, 'view_item' AS event_name UNION ALL\n  SELECT 2, 'add_to_cart' UNION ALL\n  SELECT 3, 'begin_checkout' UNION ALL\n  SELECT 4, 'purchase'\n), counts AS (\n  SELECT s.step, s.event_name, COUNT(e.user_pseudo_id) AS users\n  FROM steps s\n  LEFT JOIN ev e ON e.event_name = s.event_name\n  GROUP BY s.step, s.event_name\n)\nSELECT step, event_name, users,\n       ROUND(100 * users / LAG(users) OVER (ORDER BY step), 1) AS conv_from_prev_pct,\n       ROUND(100 - 100 * users / LAG(users) OVER (ORDER BY step), 1) AS dropoff_pct\nFROM counts\nORDER BY step;",
        trap: { title: 'Skipped steps', q: 'About 1 in 10 orders uses a “Buy now” button that skips <code>add_to_cart</code>. How does that bend this funnel, and how would you build a strict version?',
          a: 'Those buyers count at checkout and purchase without passing through the cart step, so the cart-to-checkout rate looks better than it is. For a strict funnel, take each user’s first time at each step (<code>MIN(CASE WHEN event_name = \'view_item\' THEN event_timestamp END)</code> and so on) and count a step only when it happened after the step before. Say which version a chart shows.' },
        note: 'Funnel: fixed step table + LEFT JOIN + LAG over step.',
        bq: "-- Google's public GA4 sample (Nov 2020 to Jan 2021)\nWITH ev AS (\n  SELECT DISTINCT user_pseudo_id, event_name\n  FROM `bigquery-public-data.ga4_obfuscated_sample_ecommerce.events_*`\n  WHERE _TABLE_SUFFIX BETWEEN '20201201' AND '20201231'\n    AND event_name IN ('view_item', 'add_to_cart', 'begin_checkout', 'purchase')\n)\nSELECT event_name, COUNT(*) AS users\nFROM ev\nGROUP BY event_name\nORDER BY users DESC;" },
      { id: '2.4', title: 'Landing pages', ordered: true,
        context: 'The content team wants to know which pages start most visits.',
        task: 'For November, find the first <code>page_view</code> of each session and count sessions by its <code>page_title</code>. Return <code>landing_page</code> and <code>sessions</code>, most sessions first, then by landing_page. A session is <code>user_pseudo_id</code> plus the <code>ga_session_id</code> parameter.',
        steps: ['For each November page_view, pull <code>ga_session_id</code> (int_value) and <code>page_title</code> (string_value).', 'Number the page views inside each session by time: <code>ROW_NUMBER() OVER (PARTITION BY user_pseudo_id, ga_session_id ORDER BY event_timestamp)</code>.', 'Keep the first one and count by title.'],
        hints: ['Partition by both user and session id. Module 3 shows why the session id alone is risky.', 'Wrap the numbered rows in a CTE and keep <code>WHERE rn = 1</code>.'],
        sol: "WITH pv AS (\n  SELECT user_pseudo_id,\n         (SELECT p.value.int_value FROM UNNEST(event_params) AS p WHERE p.key = 'ga_session_id') AS ga_session_id,\n         (SELECT p.value.string_value FROM UNNEST(event_params) AS p WHERE p.key = 'page_title') AS page_title,\n         event_timestamp\n  FROM events\n  WHERE " + NOV + "\n    AND event_name = 'page_view'\n), numbered AS (\n  SELECT *, ROW_NUMBER() OVER (PARTITION BY user_pseudo_id, ga_session_id ORDER BY event_timestamp) AS rn\n  FROM pv\n)\nSELECT page_title AS landing_page, COUNT(*) AS sessions\nFROM numbered\nWHERE rn = 1\nGROUP BY 1\nORDER BY sessions DESC, landing_page;",
        trap: { title: 'Same-time events', q: 'GA4 can log two page views with the same <code>event_timestamp</code>. What happens to ROW_NUMBER then, and how do you make the result stable?',
          a: 'With a tie, the database may pick either row as number 1, so the landing page can change between runs. Add a tie-breaker to the ORDER BY, such as <code>event_name</code> or a batch ordering field (GA4 has <code>batch_event_index</code> in newer exports).' },
        note: 'First event per session: ROW_NUMBER() OVER (PARTITION BY user, session ORDER BY event_timestamp) = 1.' },
      { id: '2.5', title: 'Lead-to-opportunity rate by campaign', ordered: true,
        context: 'Sales asks which campaigns bring leads that turn into opportunities. Use September and October leads, which have had time to convert.',
        task: 'For leads created before 1 November with a <code>utm_campaign</code>: per lower-case campaign, return <code>campaign</code>, <code>leads</code>, <code>leads_with_opp</code> and <code>opp_rate_pct</code> (1 dp). Most leads first, then by campaign.',
        steps: ['Reduce <code>crm_opportunities</code> to one row per lead: <code>SELECT DISTINCT lead_id</code>.', 'LEFT JOIN that list to the leads, so leads without an opportunity stay in.', 'Group by <code>LOWER(utm_campaign)</code>, count leads and matched leads, then compute the rate.'],
        hints: ['Joining leads straight to opportunities counts a lead twice when it has two opportunities.', '<code>COUNT(o.lead_id)</code> counts only matched rows.'],
        sol: "WITH opp_leads AS (\n  SELECT DISTINCT lead_id FROM crm_opportunities\n)\nSELECT LOWER(l.utm_campaign) AS campaign,\n       COUNT(*) AS leads,\n       COUNT(o.lead_id) AS leads_with_opp,\n       ROUND(100 * COUNT(o.lead_id) / COUNT(*), 1) AS opp_rate_pct\nFROM crm_leads l\nLEFT JOIN opp_leads o ON o.lead_id = l.lead_id\nWHERE l.utm_campaign IS NOT NULL\n  AND l.created_at < '2026-11-01'\nGROUP BY 1\nORDER BY leads DESC, campaign;",
        trap: { title: 'Small numbers', q: 'brand_search shows a 100% opportunity rate. Should the team move budget to it?',
          a: 'That rate rests on one lead. Show the lead count next to every rate and set a minimum (for example 20 leads) before comparing campaigns. Brand search mostly catches people who already know the company, so it would also be a poor place to scale lead generation.' },
        note: 'Collapse the many side to one row per key (SELECT DISTINCT lead_id) before joining.' },
      { id: '2.6', title: 'Repeat-purchase cohorts', ordered: true,
        context: 'The CRM team wants to know whether customers come back. Group customers by the month of their first purchase.',
        task: 'Using purchases from September to November without <code>TEST-</code> ids: per first-purchase month <code>cohort</code>, return <code>customers</code> and the % (1 dp) who bought again in the following month (<code>m1_pct</code>) and the month after (<code>m2_pct</code>). Treat <code>user_pseudo_id</code> as the customer. Oldest cohort first.',
        steps: ['List purchases: user, transaction id and the month (<code>DATE_TRUNC(\'month\', PARSE_DATE(\'%Y%m%d\', event_date))</code>). Use DISTINCT to drop repeated events.', 'Find each user’s first month with MIN.', 'Join purchases to first months and compute the month offset with <code>DATE_DIFF(\'month\', cohort, month)</code>.', 'Per cohort, count users with offset 1 and offset 2 and divide by the cohort size.'],
        hints: ['<code>COUNT(DISTINCT CASE WHEN m = 1 THEN user_pseudo_id END)</code> counts users who bought in month 1.', 'Divide by <code>COUNT(DISTINCT user_pseudo_id)</code> for the cohort size.'],
        sol: "WITH purchases AS (\n  SELECT DISTINCT user_pseudo_id,\n         ecommerce.transaction_id AS transaction_id,\n         DATE_TRUNC('month', PARSE_DATE('%Y%m%d', event_date)) AS month\n  FROM events\n  WHERE _table_suffix BETWEEN '20260901' AND '20261130'\n    AND event_name = 'purchase'\n    AND ecommerce.transaction_id NOT LIKE 'TEST-%'\n), firsts AS (\n  SELECT user_pseudo_id, MIN(month) AS cohort\n  FROM purchases\n  GROUP BY user_pseudo_id\n), activity AS (\n  SELECT DISTINCT f.cohort, p.user_pseudo_id,\n         DATE_DIFF('month', f.cohort, p.month) AS m\n  FROM purchases p\n  JOIN firsts f ON f.user_pseudo_id = p.user_pseudo_id\n)\nSELECT cohort,\n       COUNT(DISTINCT user_pseudo_id) AS customers,\n       ROUND(100 * COUNT(DISTINCT CASE WHEN m = 1 THEN user_pseudo_id END) / COUNT(DISTINCT user_pseudo_id), 1) AS m1_pct,\n       ROUND(100 * COUNT(DISTINCT CASE WHEN m = 2 THEN user_pseudo_id END) / COUNT(DISTINCT user_pseudo_id), 1) AS m2_pct\nFROM activity\nGROUP BY cohort\nORDER BY cohort;",
        trap: { title: 'Young cohorts and cookies', q: 'The November cohort shows 0% for m1 and m2, and <code>user_pseudo_id</code> is a browser cookie. What two notes go next to this table?',
          a: '1) November has no following month yet, so show its m1 and m2 as blank or leave the cohort out. 2) A cookie belongs to one browser: the same person on phone and laptop, or after clearing cookies, counts twice, which pushes repeat rates down. Where possible, use a logged-in <code>user_id</code> or a hashed email from orders.' },
        note: 'Cohorts: first month = MIN(month); offset = DATE_DIFF; share = COUNT(DISTINCT CASE WHEN m = k THEN user END) / cohort size.',
        bq: "WITH p AS (\n  SELECT user_pseudo_id, DATE_TRUNC(PARSE_DATE('%Y%m%d', event_date), MONTH) AS month\n  FROM `bigquery-public-data.ga4_obfuscated_sample_ecommerce.events_*`\n  WHERE event_name = 'purchase'\n), f AS (SELECT user_pseudo_id, MIN(month) AS cohort FROM p GROUP BY 1)\nSELECT f.cohort, DATE_DIFF(p.month, f.cohort, MONTH) AS m, COUNT(DISTINCT p.user_pseudo_id) AS customers\nFROM p JOIN f USING (user_pseudo_id)\nGROUP BY 1, 2 ORDER BY 1, 2;  -- BigQuery: DATE_DIFF(end, start, MONTH)" },
      { id: '2.7', title: 'Page paths', ordered: true,
        context: 'The UX lead wants to know where people go next from each page.',
        task: 'For November <code>page_view</code> events, find each page’s next page in the same session (by <code>page_title</code>). Skip the last page of a session and reloads of the same page. Return the top 8 pairs: <code>page</code>, <code>next_page</code>, <code>transitions</code>, <code>avg_secs</code> (1 dp). Order by transitions desc, then page, then next_page.',
        steps: ['Pull user, <code>ga_session_id</code>, <code>page_title</code> and event_timestamp for November page views.', 'Add the next page and its timestamp with <code>LEAD()</code> over user and session, ordered by time.', 'Drop rows where next_page is NULL or equals the page.', 'Group by the pair, count, and average the gap in seconds (timestamps are microseconds, so divide by 1e6).'],
        hints: ['A named window saves repetition: <code>WINDOW w AS (PARTITION BY user_pseudo_id, ga_session_id ORDER BY event_timestamp)</code>, then <code>LEAD(page) OVER w</code>.', 'Sort by transitions DESC, page, next_page and LIMIT 8.'],
        sol: "WITH pv AS (\n  SELECT user_pseudo_id,\n         (SELECT p.value.int_value FROM UNNEST(event_params) AS p WHERE p.key = 'ga_session_id') AS ga_session_id,\n         (SELECT p.value.string_value FROM UNNEST(event_params) AS p WHERE p.key = 'page_title') AS page,\n         event_timestamp\n  FROM events\n  WHERE " + NOV + "\n    AND event_name = 'page_view'\n), nxt AS (\n  SELECT page,\n         LEAD(page) OVER w AS next_page,\n         (LEAD(event_timestamp) OVER w - event_timestamp) / 1e6 AS secs_to_next\n  FROM pv\n  WINDOW w AS (PARTITION BY user_pseudo_id, ga_session_id ORDER BY event_timestamp)\n)\nSELECT page, next_page,\n       COUNT(*) AS transitions,\n       ROUND(AVG(secs_to_next), 1) AS avg_secs\nFROM nxt\nWHERE next_page IS NOT NULL AND next_page <> page\nGROUP BY page, next_page\nORDER BY transitions DESC, page, next_page\nLIMIT 8;",
        trap: { title: 'Session ids are shared', q: 'Someone partitions by <code>ga_session_id</code> alone. Why is that risky here? Write a query that counts the session ids used by more than one user.',
          a: '<code>ga_session_id</code> is the session start time in seconds, so two people who arrive in the same second get the same id, and their pages get mixed together. Check: <code>SELECT COUNT(*) FROM (SELECT sid FROM (SELECT user_pseudo_id, (SELECT p.value.int_value FROM UNNEST(event_params) p WHERE p.key = \'ga_session_id\') AS sid FROM events WHERE event_name = \'session_start\') GROUP BY sid HAVING COUNT(DISTINCT user_pseudo_id) &gt; 1)</code>. Always key sessions on user plus id.' },
        note: 'Next page: LEAD(page) OVER (PARTITION BY user, session ORDER BY event_timestamp). event_timestamp is microseconds.' }
    ] };

  // ------------------------------------------------------------------ Module 3
  var M3 = { id: 'm3', n: 3, title: 'Real-life edge cases', level: 'Advanced',
    intro: 'Real data is messy, and the mess is where analysts lose trust. These six cases cover duplicate and test data, bots, hand-tagged links, time zones, join fan-out and attribution. After each one, a trap question asks how you’d guard against the problem in your own work. The module ends with a timed case.',
    ex: [
      { id: '3.1', title: 'Revenue that is too high', ordered: false,
        context: 'Finance says GA4 revenue for November is higher than the order system. Reloads of the thank-you page resend <code>purchase</code>, and the team places test orders from the office (their ids start with <code>TEST-</code>).',
        task: 'For November purchase events, return one row: <code>purchase_events</code>, <code>transactions</code> (distinct ids), <code>duplicate_events</code>, <code>test_transactions</code>, <code>revenue_raw</code> and <code>revenue_clean</code> (each transaction once, tests excluded), both 2 dp. Use <code>ecommerce.transaction_id</code> and <code>ecommerce.purchase_revenue</code>.',
        steps: ['Pull transaction id, revenue and timestamp for November purchases.', 'Number the copies of each transaction by time with ROW_NUMBER.', 'Count events, distinct ids and test ids; sum revenue twice, once raw and once for copy 1 of non-test ids.'],
        hints: ['Duplicates = events minus distinct ids.', '<code>SUM(CASE WHEN rn = 1 AND transaction_id NOT LIKE \'TEST-%\' THEN revenue END)</code>'],
        sol: "WITH p AS (\n  SELECT ecommerce.transaction_id AS transaction_id,\n         ecommerce.purchase_revenue AS revenue,\n         event_timestamp\n  FROM events\n  WHERE " + NOV + "\n    AND event_name = 'purchase'\n), d AS (\n  SELECT *, ROW_NUMBER() OVER (PARTITION BY transaction_id ORDER BY event_timestamp) AS rn\n  FROM p\n)\nSELECT COUNT(*) AS purchase_events,\n       COUNT(DISTINCT transaction_id) AS transactions,\n       COUNT(*) - COUNT(DISTINCT transaction_id) AS duplicate_events,\n       COUNT(DISTINCT CASE WHEN transaction_id LIKE 'TEST-%' THEN transaction_id END) AS test_transactions,\n       ROUND(SUM(revenue), 2) AS revenue_raw,\n       ROUND(SUM(CASE WHEN rn = 1 AND transaction_id NOT LIKE 'TEST-%' THEN revenue END), 2) AS revenue_clean\nFROM d;",
        trap: { title: 'Stopping it upstream', q: 'Cleaning in SQL fixes the report. What would you ask the developers or the GA4 admin to change so the duplicates stop at the source?',
          a: 'Fire <code>purchase</code> once per order: set a flag in session storage or a cookie after the first send, or send the event from the server when the order is confirmed. In GA4, define internal traffic rules for the office IP range and activate the filter, and keep test orders on a staging property. Keep the SQL dedupe as a safety net.' },
        note: 'Dedupe transactions: ROW_NUMBER() OVER (PARTITION BY transaction_id ORDER BY event_timestamp) = 1; drop TEST- ids; show raw and clean side by side.',
        bq: "SELECT ecommerce.transaction_id, COUNT(*) AS copies\nFROM `bigquery-public-data.ga4_obfuscated_sample_ecommerce.events_*`\nWHERE _TABLE_SUFFIX BETWEEN '20201201' AND '20201231'\n  AND event_name = 'purchase'\nGROUP BY 1\nHAVING COUNT(*) > 1\nORDER BY copies DESC;" },
      { id: '3.2', title: 'Bots and internal traffic', ordered: true,
        context: 'A scraper hit the site in October, and the office team’s visits carry <code>traffic_type = \'internal\'</code> in <code>event_params</code>. Both distort engagement numbers.',
        task: 'Across all daily data (skip intraday tables), build sessions (user plus <code>ga_session_id</code>) and return the suspicious ones: <code>user_pseudo_id</code>, <code>ga_session_id</code>, <code>page_views</code>, and <code>reason</code>. A session is <code>internal</code> if any of its events has traffic_type internal; otherwise it is a <code>bot</code> if it has more than 100 page views. Order by page_views desc, then ga_session_id.',
        steps: ['For each event, pull <code>ga_session_id</code> and <code>traffic_type</code>.', 'Group by user and session: count page_view events and flag internal with <code>MAX(CASE WHEN traffic_type = \'internal\' THEN 1 ELSE 0 END)</code>.', 'Keep sessions that are internal or have more than 100 page views, and label the reason with CASE.'],
        hints: ['Skip intraday rows with <code>_table_suffix NOT LIKE \'intraday%\'</code>.', 'Count page views inside the group with <code>SUM(CASE WHEN event_name = \'page_view\' THEN 1 ELSE 0 END)</code>.'],
        sol: "WITH ev AS (\n  SELECT user_pseudo_id, event_name,\n         (SELECT p.value.int_value FROM UNNEST(event_params) AS p WHERE p.key = 'ga_session_id') AS ga_session_id,\n         (SELECT p.value.string_value FROM UNNEST(event_params) AS p WHERE p.key = 'traffic_type') AS traffic_type\n  FROM events\n  WHERE _table_suffix NOT LIKE 'intraday%'\n), sessions AS (\n  SELECT user_pseudo_id, ga_session_id,\n         SUM(CASE WHEN event_name = 'page_view' THEN 1 ELSE 0 END) AS page_views,\n         MAX(CASE WHEN traffic_type = 'internal' THEN 1 ELSE 0 END) AS is_internal\n  FROM ev\n  GROUP BY user_pseudo_id, ga_session_id\n)\nSELECT user_pseudo_id, ga_session_id, page_views,\n       CASE WHEN is_internal = 1 THEN 'internal' ELSE 'bot' END AS reason\nFROM sessions\nWHERE is_internal = 1 OR page_views > 100\nORDER BY page_views DESC, ga_session_id;",
        trap: { title: 'Choosing a bot threshold', q: 'Why is “more than 100 page views” a weak rule on its own, and what would you add?',
          a: 'A keen shopper can pass 100 views on a big catalogue, and a slow bot can stay under it. Combine signals: page views per minute, sessions with no scrolling or engagement time, many sessions from one user in a short time, unusual user agents or data-centre locations. Keep the flag as a column in a cleaned table so every report excludes the same sessions.' },
        note: 'Flag sessions with MAX(CASE …) for any-event conditions and SUM(CASE …) for counts; keep flags as columns.' },
      { id: '3.3', title: 'Messy UTMs and click ids', ordered: true,
        context: 'Channel reports show a large “(not set)” line. UTMs arrive as <code>source</code> and <code>medium</code> parameters on <code>session_start</code>, and <code>page_location</code> can carry a <code>gclid</code>. Some links were tagged by hand with different capitals.',
        task: 'Count November sessions by <code>source</code> and <code>medium</code>. Lower-case the source. No source gives <code>(direct)</code> / <code>(none)</code>; a source with no medium gives <code>(not set)</code>. Add <code>with_gclid</code>: sessions whose <code>page_location</code> contains a gclid. Return <code>source</code>, <code>medium</code>, <code>sessions</code>, <code>with_gclid</code>. Order by sessions desc, then source, then medium.',
        steps: ['For each November session_start, pull source (lower-case), medium and page_location with scalar subqueries.', 'Label blanks with COALESCE, and use CASE to tell “no source at all” from “source without medium”.', 'Count sessions and sessions with a gclid per pair.'],
        hints: ['Keep one scalar subquery per parameter. A <code>CROSS JOIN UNNEST(event_params)</code> drops every session that has no source parameter, which removes direct traffic.', '<code>COUNTIF(REGEXP_CONTAINS(page_location, \'gclid=\'))</code>'],
        sol: "WITH s AS (\n  SELECT\n    LOWER((SELECT p.value.string_value FROM UNNEST(event_params) AS p WHERE p.key = 'source')) AS src,\n    (SELECT p.value.string_value FROM UNNEST(event_params) AS p WHERE p.key = 'medium') AS med,\n    (SELECT p.value.string_value FROM UNNEST(event_params) AS p WHERE p.key = 'page_location') AS page_location\n  FROM events\n  WHERE " + NOV + "\n    AND event_name = 'session_start'\n)\nSELECT COALESCE(src, '(direct)') AS source,\n       COALESCE(med, CASE WHEN src IS NULL THEN '(none)' ELSE '(not set)' END) AS medium,\n       COUNT(*) AS sessions,\n       COUNTIF(REGEXP_CONTAINS(page_location, 'gclid=')) AS with_gclid\nFROM s\nGROUP BY 1, 2\nORDER BY sessions DESC, source, medium;",
        trap: { title: 'Arrays that drop rows', q: 'You also need revenue by <code>item_category</code> from the <code>items</code> array, and purchases with an empty <code>items</code> list must still appear. Which join do you use, and what else inflates the numbers once you unnest?',
          a: '<code>LEFT JOIN UNNEST(items) AS i ON TRUE</code> keeps events with an empty list; a comma join or <code>CROSS JOIN UNNEST</code> drops them. After unnesting there is one row per item, so <code>SUM(ecommerce.purchase_revenue)</code> repeats once per item. Sum <code>i.price * i.quantity</code> at item level, or total the event revenue before you unnest.' },
        note: 'One scalar subquery per parameter keeps every row; LEFT JOIN UNNEST(items) AS i ON TRUE for arrays; LOWER and COALESCE the labels.',
        bq: "SELECT\n  LOWER((SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'source')) AS source,\n  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'medium') AS medium,\n  COUNT(*) AS sessions\nFROM `bigquery-public-data.ga4_obfuscated_sample_ecommerce.events_*`\nWHERE _TABLE_SUFFIX BETWEEN '20201201' AND '20201231'\n  AND event_name = 'session_start'\nGROUP BY 1, 2\nORDER BY sessions DESC;" },
      { id: '3.4', title: 'Rolling ROAS and time zones', ordered: true,
        context: 'Daily ROAS is too noisy to act on. The team wants a 7-day rolling view for November that blends all ad spend with clean GA4 revenue.',
        task: 'For each day in November return <code>date</code>, <code>spend_7d</code>, <code>revenue_7d</code> (GA4 purchase revenue, one row per transaction, no tests) and <code>roas_7d</code>, all 2 dp. Each value covers that day and the 6 days before, so 1 November includes 26 to 31 October. Order by date.',
        steps: ['Sum spend per day from 26 October.', 'Reduce purchases to one row per transaction and day (no tests), then sum revenue per day using <code>PARSE_DATE</code> on <code>event_date</code>.', 'Join the two daily tables on date.', 'Apply <code>SUM(…) OVER (ORDER BY date ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)</code>, then keep November.'],
        hints: ['Use <code>event_date</code> for the day. It is in the same New York time zone as <code>ad_spend.date</code>.', '<code>ANY_VALUE(ecommerce.purchase_revenue)</code> with <code>GROUP BY event_date, ecommerce.transaction_id</code> gives one revenue per order.'],
        sol: "WITH spend AS (\n  SELECT date, SUM(spend) AS spend\n  FROM ad_spend\n  WHERE date BETWEEN '2026-10-26' AND '2026-11-30'\n  GROUP BY date\n), tx AS (\n  SELECT event_date, ecommerce.transaction_id AS transaction_id,\n         ANY_VALUE(ecommerce.purchase_revenue) AS revenue\n  FROM events\n  WHERE _table_suffix BETWEEN '20261026' AND '20261130'\n    AND event_name = 'purchase'\n    AND ecommerce.transaction_id NOT LIKE 'TEST-%'\n  GROUP BY event_date, ecommerce.transaction_id\n), rev AS (\n  SELECT PARSE_DATE('%Y%m%d', event_date) AS date, SUM(revenue) AS revenue\n  FROM tx\n  GROUP BY 1\n), daily AS (\n  SELECT s.date, s.spend, COALESCE(r.revenue, 0) AS revenue\n  FROM spend s\n  LEFT JOIN rev r ON r.date = s.date\n), rolled AS (\n  SELECT date,\n         SUM(spend) OVER w AS spend_7d,\n         SUM(revenue) OVER w AS revenue_7d\n  FROM daily\n  WINDOW w AS (ORDER BY date ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)\n)\nSELECT date,\n       ROUND(spend_7d, 2) AS spend_7d,\n       ROUND(revenue_7d, 2) AS revenue_7d,\n       ROUND(revenue_7d / NULLIF(spend_7d, 0), 2) AS roas_7d\nFROM rolled\nWHERE date >= '2026-11-01'\nORDER BY date;",
        trap: { title: 'UTC dates and missing days', q: 'A colleague used <code>DATE(TIMESTAMP_MICROS(event_timestamp))</code> for the day, and another dataset leaves out days with no spend. What goes wrong in each case?',
          a: '<code>event_timestamp</code> is UTC, while <code>event_date</code> and the ad account use New York time, so evening orders move to the next day and revenue no longer lines up with spend. The offset also changes when daylight saving ends on 1 November. With missing days, <code>ROWS 6 PRECEDING</code> reaches back more than 7 calendar days. Join to a calendar table with one row per day first, or use a date-based RANGE frame where your database supports it.' },
        note: 'Rolling ratio: aggregate each source per day, join on date, window, then filter. Use the same time zone on both sides; fill missing days with a calendar.' },
      { id: '3.5', title: 'Spend to pipeline without fan-out', ordered: true,
        context: 'Sales wants cost per lead and cost per opportunity by campaign for November. The form webhook sometimes fires twice, QA submits test leads, a lead can have several opportunities, and platform campaign names use different capitals from <code>utm_campaign</code>.',
        task: 'Clean November leads: drop test emails (ending <code>example.com</code>, or containing <code>test</code> or <code>asdf</code>) and keep the first lead per email. For every campaign in November <code>ad_spend</code>, return <code>campaign</code> (lower-case), <code>spend</code>, <code>leads</code>, <code>leads_with_opp</code>, <code>pipeline</code> (sum of opportunity amounts), <code>cost_per_lead</code> and <code>cost_per_opp_lead</code> (2 dp). Campaigns with no leads show 0 leads. Highest spend first.',
        steps: ['Clean the leads: filter November and test emails, then keep the first row per email with <code>QUALIFY ROW_NUMBER() OVER (PARTITION BY LOWER(email) ORDER BY created_at) = 1</code>.', 'Collapse opportunities to one row per lead with their count and total amount.', 'Count leads, leads with an opportunity and pipeline per lower-case campaign.', 'Sum November spend per lower-case campaign name, then LEFT JOIN the lead numbers to it.'],
        hints: ['Bring every table to one row per campaign (or per lead) before you join them.', 'Join on <code>LOWER(campaign_name)</code> and <code>LOWER(utm_campaign)</code>.'],
        sol: "WITH leads AS (\n  " + CLEAN_LEADS + "\n), opp AS (\n  SELECT lead_id, COUNT(*) AS opps, SUM(amount) AS pipeline\n  FROM crm_opportunities\n  GROUP BY lead_id\n), by_campaign AS (\n  SELECT LOWER(l.utm_campaign) AS campaign,\n         COUNT(*) AS leads,\n         COUNT(o.lead_id) AS leads_with_opp,\n         SUM(o.pipeline) AS pipeline\n  FROM leads l\n  LEFT JOIN opp o ON o.lead_id = l.lead_id\n  WHERE l.utm_campaign IS NOT NULL\n  GROUP BY 1\n), sp AS (\n  SELECT LOWER(campaign_name) AS campaign, SUM(spend) AS spend\n  FROM ad_spend\n  WHERE date >= '2026-11-01' AND date < '2026-12-01'\n  GROUP BY 1\n)\nSELECT sp.campaign,\n       ROUND(sp.spend, 2) AS spend,\n       COALESCE(b.leads, 0) AS leads,\n       COALESCE(b.leads_with_opp, 0) AS leads_with_opp,\n       COALESCE(b.pipeline, 0) AS pipeline,\n       ROUND(sp.spend / NULLIF(b.leads, 0), 2) AS cost_per_lead,\n       ROUND(sp.spend / NULLIF(b.leads_with_opp, 0), 2) AS cost_per_opp_lead\nFROM sp\nLEFT JOIN by_campaign b ON b.campaign = sp.campaign\nORDER BY spend DESC;",
        trap: { title: 'Fan-out and match rate', q: 'A colleague joins <code>crm_leads</code> straight to <code>crm_opportunities</code> and then to the daily <code>ad_spend</code> rows by campaign. Name the two ways their totals go wrong, and one check that would catch it.',
          a: 'A lead with two opportunities counts twice, so leads go up. Each day’s spend row repeats once for every matching lead, so spend goes up too. The check: compare totals after the join with each table’s own total, for example <code>SUM(spend)</code> must still equal raw November spend. Also report the share of leads with no <code>utm_campaign</code> or <code>ga_client_id</code>: that match rate limits how much you can attribute.' },
        note: 'Pre-aggregate each source to the join grain, dedupe with QUALIFY ROW_NUMBER() = 1, LOWER both keys, and compare totals before and after the join.' },
      { id: '3.6', title: 'First, last and last non-direct touch', ordered: true,
        context: 'For November leads, sales asks which channels deserve credit. Leads carry <code>ga_client_id</code>, which matches <code>events.user_pseudo_id</code> when the hidden form field worked.',
        task: 'Use the clean November leads from 3.5. A lead’s touches are its user’s sessions (<code>session_start</code>, daily tables) that started at or before <code>created_at</code>. Label each session <code>source / medium</code> with lower-case source, using <code>(direct)</code> and <code>(none)</code> when missing. Per lead pick the first touch, the last touch, and the last non-direct touch (the latest session from a source other than <code>(direct)</code>, falling back to direct when that is all there is). Leads with no touches are <code>unmatched</code>. Return <code>channel</code>, <code>first_touch</code>, <code>last_touch</code>, <code>last_non_direct</code> (lead counts). Order by last_non_direct desc, then channel.',
        steps: ['Clean the leads (reuse 3.5).', 'Build sessions with user, start time (<code>TIMESTAMP_MICROS(event_timestamp)</code>) and channel label.', 'Join each lead to its user’s sessions that started at or before the lead, and number them three ways with ROW_NUMBER: by time, by time descending, and by “is direct” then time descending.', 'Per lead, pick the channel at number 1 for each model, with <code>\'unmatched\'</code> where there is none.', 'Stack the three models with UNION ALL and count leads per channel and model.'],
        hints: ['Start from the leads with a LEFT JOIN when you pick the winners, so unmatched leads stay in the count.', 'Order for last non-direct: <code>ORDER BY CASE WHEN channel LIKE \'(direct)%\' THEN 1 ELSE 0 END, ts DESC</code>.'],
        sol: "WITH leads AS (\n  " + CLEAN_LEADS + "\n), sessions AS (\n  SELECT user_pseudo_id,\n         TIMESTAMP_MICROS(event_timestamp) AS ts,\n         COALESCE(LOWER((SELECT p.value.string_value FROM UNNEST(event_params) AS p WHERE p.key = 'source')), '(direct)')\n           || ' / ' ||\n         COALESCE((SELECT p.value.string_value FROM UNNEST(event_params) AS p WHERE p.key = 'medium'), '(none)') AS channel\n  FROM events\n  WHERE _table_suffix NOT LIKE 'intraday%'\n    AND event_name = 'session_start'\n), ranked AS (\n  SELECT l.lead_id, s.channel,\n         ROW_NUMBER() OVER (PARTITION BY l.lead_id ORDER BY s.ts) AS first_rn,\n         ROW_NUMBER() OVER (PARTITION BY l.lead_id ORDER BY s.ts DESC) AS last_rn,\n         ROW_NUMBER() OVER (PARTITION BY l.lead_id\n                            ORDER BY CASE WHEN s.channel LIKE '(direct)%' THEN 1 ELSE 0 END, s.ts DESC) AS lnd_rn\n  FROM leads l\n  JOIN sessions s ON s.user_pseudo_id = l.ga_client_id AND s.ts <= l.created_at\n), per_lead AS (\n  SELECT l.lead_id,\n         COALESCE(MAX(CASE WHEN r.first_rn = 1 THEN r.channel END), 'unmatched') AS first_touch,\n         COALESCE(MAX(CASE WHEN r.last_rn = 1 THEN r.channel END), 'unmatched') AS last_touch,\n         COALESCE(MAX(CASE WHEN r.lnd_rn = 1 THEN r.channel END), 'unmatched') AS last_non_direct\n  FROM leads l\n  LEFT JOIN ranked r ON r.lead_id = l.lead_id\n  GROUP BY l.lead_id\n), models AS (\n  SELECT 'first' AS model, first_touch AS channel FROM per_lead UNION ALL\n  SELECT 'last', last_touch FROM per_lead UNION ALL\n  SELECT 'lnd', last_non_direct FROM per_lead\n)\nSELECT channel,\n       SUM(CASE WHEN model = 'first' THEN 1 ELSE 0 END) AS first_touch,\n       SUM(CASE WHEN model = 'last' THEN 1 ELSE 0 END) AS last_touch,\n       SUM(CASE WHEN model = 'lnd' THEN 1 ELSE 0 END) AS last_non_direct\nFROM models\nGROUP BY channel\nORDER BY last_non_direct DESC, channel;",
        trap: { title: 'Reconcile before you present', q: 'GA4 shows more <code>generate_lead</code> events in November than you have clean CRM leads, and Google Ads reports yet another number. Walk through the 5-point reconciliation checklist in order.',
          a: '1) Dates and time zones: GA4 event_date (property time zone), CRM created_at (UTC) and the ad account time zone. 2) Filters: test leads, internal traffic, intraday tables and which campaigns are in scope. 3) Grain and fan-out: events, leads and opportunities, and any join that repeats rows. 4) Deduplication: webhook retries, double-fired events, the same email twice. 5) Attribution window and model: Google Ads uses its own window and model and dates conversions by click. Line the numbers up one source at a time and explain each gap.' },
        note: 'Attribution: touches = sessions before the conversion; ROW_NUMBER per lead by ts, ts DESC, and (is_direct, ts DESC); LEFT JOIN so unmatched leads stay visible.' }
    ] };

  var CAPSTONE = {
    id: 'CAP', title: 'Capstone: spend up, pipeline flat', minutes: 45, ordered: true,
    brief: 'The CMO writes: “Paid search spend went up a lot in November but pipeline didn’t move. Where did the money go?” You have 45 minutes. Explore with the editor, write your diagnosis, then score it against the checklist.',
    task: 'Your final query compares <strong>October and November</strong> for every Google Ads campaign: <code>month</code> (first day of the month), <code>campaign</code> (lower-case), <code>spend</code>, <code>clicks</code>, clean <code>leads</code>, <code>leads_with_opp</code> and <code>opp_rate_pct</code> (1 dp). Opportunities take up to 18 days to appear, so only count leads created before 13 November. Order by campaign, then month.',
    steps: ['Sum Google Ads spend and clicks per month and lower-case campaign for October and November.', 'Clean October and November leads (tests out, first per email), and keep those created before 13 November.', 'Collapse opportunities to one row per lead and count leads with one per month and campaign.', 'LEFT JOIN the lead numbers onto the spend rows, so a campaign with spend and no mature leads still shows.'],
    hints: ['Join the two sides on both month and campaign.', 'The opportunity rate is <code>100 * leads_with_opp / NULLIF(leads, 0)</code>.'],
    sol: "WITH sp AS (\n  SELECT DATE_TRUNC('month', date) AS month, LOWER(campaign_name) AS campaign,\n         SUM(spend) AS spend, SUM(clicks) AS clicks\n  FROM ad_spend\n  WHERE platform = 'google_ads' AND date >= '2026-10-01' AND date < '2026-12-01'\n  GROUP BY 1, 2\n), leads AS (\n  SELECT *\n  FROM crm_leads\n  WHERE created_at >= '2026-10-01' AND created_at < '2026-12-01'\n    AND email NOT LIKE '%example.com'\n    AND email NOT LIKE '%test%'\n    AND email NOT LIKE '%asdf%'\n  QUALIFY ROW_NUMBER() OVER (PARTITION BY LOWER(email) ORDER BY created_at) = 1\n), opp AS (\n  SELECT DISTINCT lead_id FROM crm_opportunities\n), lc AS (\n  SELECT DATE_TRUNC('month', l.created_at) AS month, LOWER(l.utm_campaign) AS campaign,\n         COUNT(*) AS leads, COUNT(o.lead_id) AS leads_with_opp\n  FROM leads l\n  LEFT JOIN opp o ON o.lead_id = l.lead_id\n  WHERE l.created_at < '2026-11-13'\n  GROUP BY 1, 2\n)\nSELECT sp.month, sp.campaign,\n       ROUND(sp.spend, 2) AS spend,\n       sp.clicks,\n       COALESCE(lc.leads, 0) AS leads,\n       COALESCE(lc.leads_with_opp, 0) AS leads_with_opp,\n       ROUND(100 * lc.leads_with_opp / NULLIF(lc.leads, 0), 1) AS opp_rate_pct\nFROM sp\nLEFT JOIN lc ON lc.month = sp.month AND lc.campaign = sp.campaign\nORDER BY sp.campaign, sp.month;",
    rubric: [
      'Quantified the spend increase by campaign and named its source: a new broad-match campaign plus a small rise on non-brand.',
      'Showed that leads rose while the new campaign’s lead-to-opportunity rate sits far below the other campaigns.',
      'Adjusted for timing: recent leads haven’t had time to become opportunities, and November closed-won can’t be judged yet.',
      'Cleaned the CRM data first (test leads, webhook duplicates) and avoided fan-out from several opportunities per lead.',
      'Noted that Google’s own platform conversions rose and are no evidence of pipeline.',
      'Recommended an action: cut or restructure broad match (negative keywords, tighter match types) and send qualified-lead or opportunity conversions back to Google Ads so bidding learns from quality.'
    ]
  };

  var SETUP = {
    warmup: "-- Run this first to see how GA4 rows look\nSELECT event_date, event_name, user_pseudo_id,\n       (SELECT p.value.string_value FROM UNNEST(event_params) AS p WHERE p.key = 'page_title') AS page_title,\n       _table_suffix\nFROM events\nWHERE _table_suffix = '20261101'\nLIMIT 10;",
    dialect: [
      ['Pull one event parameter', "(SELECT p.value.string_value FROM UNNEST(event_params) AS p WHERE p.key = 'x'). The form without an alias works here too", "Same, or (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'x')"],
      ['Wildcard tables', 'events, with a _table_suffix column', '`project.dataset.events_*` with the _TABLE_SUFFIX pseudo-column'],
      ['Days between dates', "DATE_DIFF('day', start, end)", 'DATE_DIFF(end, start, DAY): end first, unit last'],
      ['Truncate to month', "DATE_TRUNC('month', d)", 'DATE_TRUNC(d, MONTH)'],
      ['Text to date', "PARSE_DATE('%Y%m%d', event_date)", 'Same'],
      ['Micros to timestamp', 'TIMESTAMP_MICROS(event_timestamp)', 'Same'],
      ['Safe division', 'SAFE_DIVIDE(a, b) or a / NULLIF(b, 0)', 'Same'],
      ['Regex test and extract', "REGEXP_CONTAINS(s, 'gclid='), REGEXP_EXTRACT(s, 'gclid=([^&]+)', 1)", "Same, with no group number; BigQuery returns NULL on no match where this engine returns ''"],
      ['Filter on a window', 'QUALIFY ROW_NUMBER() OVER (…) = 1', 'Same (BigQuery also needs a WHERE, GROUP BY or HAVING in that query)'],
      ['Count with a condition', 'COUNTIF(cond)', 'Same'],
      ['Array element', 'arr[1] (counting from 1)', 'arr[OFFSET(0)] (from 0) or arr[ORDINAL(1)]']
    ]
  };

  var MODULES = [M1, M2, M3];
  // flat list of graded exercises, in course order
  var EXERCISES = [];
  M1.units.forEach(function (u) { u.ex.forEach(function (e) { e.module = 'm1'; e.unit = u.id; EXERCISES.push(e); }); });
  M2.ex.forEach(function (e) { e.module = 'm2'; EXERCISES.push(e); });
  M3.ex.forEach(function (e) { e.module = 'm3'; EXERCISES.push(e); });

  var api = { MODULES: MODULES, EXERCISES: EXERCISES, CAPSTONE: CAPSTONE, SETUP: SETUP };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MT_COURSE = api;
})(this);
