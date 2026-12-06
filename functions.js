/* SQL functions cheat sheet: Redshift/Postgres syntax, with whether each one runs in this app (SQLite).
   app: 'yes' | 'no' | any other text = the app's alternative spelling. Text in `backticks` renders as code. */
(function (root) {
  var FUNCTIONS = [
    { id: 'aggregate', title: 'Aggregate functions',
      intro: 'An aggregate collapses many rows into one value per group. Every other column in SELECT must appear in GROUP BY.',
      rows: [
        ['COUNT(*)', 'Counts rows, including rows with NULLs', 'COUNT(*) AS bookings', 'yes'],
        ['COUNT(col)', 'Counts non-NULL values in a column', 'COUNT(country)', 'yes'],
        ['COUNT(DISTINCT col)', 'Counts unique non-NULL values', 'COUNT(DISTINCT user_id) AS customers', 'yes'],
        ['SUM(col)', 'Adds values; NULLs are skipped', 'SUM(gross_value) AS revenue', 'yes'],
        ['AVG(col)', 'Mean of non-NULL values (NULLs shrink the denominator)', 'AVG(COALESCE(revenue, 0))', 'yes'],
        ['MIN(col) / MAX(col)', 'Smallest / largest value; works on dates and text', 'MIN(booking_date) AS first_booking', 'yes'],
        ['MEDIAN(col)', 'Middle value, robust to outliers', 'MEDIAN(gross_value)', 'yes'],
        ['PERCENTILE_CONT(p) WITHIN GROUP (ORDER BY col)', 'Value at percentile p (0.9 = p90)', 'PERCENTILE_CONT(0.9) WITHIN GROUP (ORDER BY gross_value)', 'no'],
        ['STDDEV(col) / VARIANCE(col)', 'Spread of values; used in significance tests', 'STDDEV(revenue)', 'no'],
        ['LISTAGG(col, \', \')', 'Joins values into one string', 'LISTAGG(campaign, \', \') WITHIN GROUP (ORDER BY send_date)', 'GROUP_CONCAT(col, \', \')'],
        ['APPROXIMATE COUNT(DISTINCT col)', 'Fast estimate on huge tables', 'APPROXIMATE COUNT(DISTINCT user_id)', 'no'],
        ['BOOL_OR(cond) / BOOL_AND(cond)', 'True if any / all rows meet the condition', 'BOOL_OR(status = \'completed\')', 'MAX(CASE WHEN … THEN 1 ELSE 0 END)']
      ],
      notes: [
        '**Conditional aggregation** counts a subset inside one GROUP BY: `SUM(CASE WHEN status = \'cancelled\' THEN 1 ELSE 0 END)`. Postgres and this app also accept `COUNT(*) FILTER (WHERE …)`; Redshift does not.',
        '`WHERE` filters rows before grouping; `HAVING` filters groups after: `HAVING COUNT(*) > 100`.'
      ] },
    { id: 'window', title: 'Window functions',
      intro: 'A window function computes a value for every row from related rows, without collapsing them. Shape: `fn() OVER (PARTITION BY group ORDER BY sort [frame])`.',
      rows: [
        ['ROW_NUMBER()', '1, 2, 3 within each partition, no ties', 'ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY booking_date)', 'yes'],
        ['RANK()', 'Ties share a rank, then a gap: 1, 1, 3', 'RANK() OVER (ORDER BY revenue DESC)', 'yes'],
        ['DENSE_RANK()', 'Ties share a rank, no gap: 1, 1, 2', 'DENSE_RANK() OVER (PARTITION BY country ORDER BY revenue DESC)', 'yes'],
        ['NTILE(n)', 'Splits rows into n equal buckets', 'NTILE(10) OVER (ORDER BY revenue DESC)', 'yes'],
        ['PERCENT_RANK() / CUME_DIST()', 'Relative position from 0 to 1', 'PERCENT_RANK() OVER (ORDER BY ltv)', 'yes'],
        ['LAG(col, n, default)', 'Value n rows earlier (default 1)', 'LAG(signups) OVER (ORDER BY month)', 'yes'],
        ['LEAD(col, n, default)', 'Value n rows later', 'LEAD(booking_date) OVER (PARTITION BY user_id ORDER BY booking_date)', 'yes'],
        ['FIRST_VALUE(col) / LAST_VALUE(col)', 'First / last value in the frame', 'FIRST_VALUE(channel) OVER (PARTITION BY user_id ORDER BY ts ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING)', 'yes'],
        ['NTH_VALUE(col, n)', 'The n-th value in the frame', 'NTH_VALUE(channel, 2) OVER (…)', 'yes'],
        ['SUM(col) OVER (ORDER BY …)', 'Running total', 'SUM(revenue) OVER (ORDER BY month ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)', 'yes'],
        ['AVG(col) OVER (… ROWS n PRECEDING)', 'Moving average', 'AVG(spend) OVER (ORDER BY day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)', 'yes'],
        ['SUM(col) OVER (PARTITION BY …)', 'Group total on every row, for shares', 'revenue / SUM(revenue) OVER (PARTITION BY month)', 'yes'],
        ['COUNT(*) OVER ()', 'Total row count on every row', 'COUNT(*) OVER () AS total_rows', 'yes']
      ],
      notes: [
        '**Frame clause:** `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` (running), `ROWS BETWEEN 6 PRECEDING AND CURRENT ROW` (moving 7), `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING` (whole partition). Redshift requires a frame for FIRST_VALUE, LAST_VALUE and any aggregate window with ORDER BY.',
        '**Filtering on a window result:** you can\'t use it in the same query\'s WHERE. Wrap it in a CTE and filter outside, or use `QUALIFY rn = 1` in Redshift, BigQuery and Snowflake (not in this app).'
      ] },
    { id: 'conditional', title: 'Conditional and NULL functions',
      intro: 'These decide values row by row and stop NULLs breaking your maths.',
      rows: [
        ['CASE WHEN … THEN … ELSE … END', 'If/else per row; first true branch wins; no ELSE means NULL', 'CASE WHEN gross_value >= 200 THEN \'high\' ELSE \'standard\' END', 'yes'],
        ['CASE col WHEN v THEN … END', 'Short form for matching one column to values', 'CASE service WHEN \'boarding\' THEN \'overnight\' ELSE \'daytime\' END', 'yes'],
        ['COALESCE(a, b, …)', 'First non-NULL argument', 'COALESCE(country, \'unknown\')', 'yes'],
        ['NULLIF(a, b)', 'NULL when a = b; avoids divide-by-zero', 'clicks / NULLIF(impressions, 0)', 'yes'],
        ['NVL(a, b) / ISNULL(a, b)', 'Two-argument COALESCE (Redshift)', 'NVL(revenue, 0)', 'COALESCE or IFNULL'],
        ['NVL2(expr, if_not_null, if_null)', 'Picks a value based on whether expr is NULL', 'NVL2(first_booking, \'customer\', \'lead\')', 'CASE WHEN expr IS NOT NULL …'],
        ['GREATEST(a, b, …) / LEAST(a, b, …)', 'Largest / smallest of several values in one row', 'GREATEST(last_email_date, last_booking_date)', 'MAX(a, b) / MIN(a, b)'],
        ['DECODE(col, v1, r1, v2, r2, default)', 'Redshift shorthand for CASE matching', 'DECODE(variant, \'treatment\', 1, 0)', 'CASE'],
        ['IS NULL / IS NOT NULL', 'Tests for NULL; = NULL is never true', 'WHERE country IS NULL', 'yes']
      ],
      notes: [
        'NULL rules to remember: `NOT IN (subquery)` returns nothing if the subquery holds a NULL, so prefer `NOT EXISTS`. `x <> \'a\'` silently drops NULL rows too.'
      ] },
    { id: 'dates', title: 'Date and time functions',
      intro: 'Marketing questions are mostly time questions: bucket by period, measure gaps, build windows.',
      rows: [
        ['DATE_TRUNC(\'unit\', d)', 'Rounds down to the start of day, week (Monday), month, quarter or year', 'DATE_TRUNC(\'month\', signup_date)', 'yes'],
        ['DATEDIFF(\'unit\', start, end)', 'end minus start in days, weeks, months or years. Months count calendar boundaries crossed', 'DATEDIFF(\'day\', signup_date, booking_date)', 'yes'],
        ['DATEADD(\'unit\', n, d)', 'Adds n units; negative n subtracts', 'DATEADD(\'day\', 60, assigned_date)', 'yes'],
        ['CURRENT_DATE', 'Today\'s date', 'WHERE booking_date >= DATEADD(\'day\', -30, CURRENT_DATE)', 'yes'],
        ['GETDATE() / SYSDATE', 'Current timestamp', 'GETDATE()', 'datetime(\'now\')'],
        ['EXTRACT(part FROM d) / DATE_PART(\'part\', d)', 'One part as a number: year, month, day, dow (0 = Sunday), hour', 'EXTRACT(dow FROM booking_date)', 'strftime(\'%w\', d)'],
        ['TO_CHAR(d, \'format\')', 'Formats a date as text', 'TO_CHAR(booking_date, \'YYYY-MM\')', 'strftime(\'%Y-%m\', d)'],
        ['d::date / CAST(ts AS DATE)', 'Drops the time from a timestamp', 'event_ts::date', 'date(ts)'],
        ['TO_DATE(\'text\', \'format\')', 'Parses text into a date', 'TO_DATE(\'07/03/2026\', \'DD/MM/YYYY\')', 'no'],
        ['LAST_DAY(d)', 'Last day of that month', 'LAST_DAY(signup_date)', 'date(d, \'start of month\', \'+1 month\', \'-1 day\')'],
        ['MONTHS_BETWEEN(end, start)', 'Fractional months between two dates', 'MONTHS_BETWEEN(CURRENT_DATE, signup_date)', 'no'],
        ['CONVERT_TIMEZONE(\'from\', \'to\', ts)', 'Shifts a timestamp between time zones', 'CONVERT_TIMEZONE(\'UTC\', \'Europe/Sofia\', event_ts)', 'no']
      ],
      notes: [
        '**Date filters:** use a half-open range, `d >= \'2026-03-01\' AND d < \'2026-04-01\'`. It never misses the last day when the column holds timestamps.',
        '**BigQuery spells these differently:** `DATE_TRUNC(d, MONTH)`, `DATE_DIFF(end, start, DAY)` and `DATE_ADD(d, INTERVAL 60 DAY)`. The unit goes last, and DATE_DIFF puts the end date first.'
      ] },
    { id: 'strings', title: 'String functions',
      intro: 'Used to clean campaign names, normalise channels and pull UTM parameters out of URLs.',
      rows: [
        ['LOWER(s) / UPPER(s)', 'Changes case; normalise before grouping', 'LOWER(utm_source)', 'yes'],
        ['TRIM(s) / LTRIM / RTRIM', 'Removes surrounding spaces or given characters', 'TRIM(campaign_name)', 'yes'],
        ['LEN(s) / LENGTH(s)', 'Number of characters', 'LENGTH(campaign)', 'LENGTH'],
        ['SUBSTRING(s, start, len)', 'Part of a string; positions start at 1', 'SUBSTRING(campaign, 1, 7)', 'yes'],
        ['LEFT(s, n) / RIGHT(s, n)', 'First / last n characters', 'LEFT(postcode, 2)', 'SUBSTR(s, 1, n)'],
        ['POSITION(sub IN s) / STRPOS(s, sub)', 'Where sub starts; 0 if missing', 'STRPOS(url, \'?\')', 'INSTR(s, sub)'],
        ['SPLIT_PART(s, delim, n)', 'The n-th piece after splitting', 'SPLIT_PART(campaign, \'_\', 2)', 'no'],
        ['REPLACE(s, from, to)', 'Replaces every occurrence', 'REPLACE(channel, \'-\', \'_\')', 'yes'],
        ['CONCAT(a, b) / a || b', 'Joins strings', 'country || \'-\' || channel', 'yes'],
        ['s LIKE \'pat%\'', 'Pattern match: % any run, _ one character. Case-sensitive in Redshift, not in this app', 'campaign LIKE \'winback_%\'', 'yes'],
        ['s ILIKE \'pat%\'', 'Case-insensitive LIKE', 'utm_source ILIKE \'google%\'', 'LOWER(s) LIKE'],
        ['REGEXP_SUBSTR(s, pattern)', 'Pulls out the part matching a regex', 'REGEXP_SUBSTR(url, \'utm_source=[^&]+\')', 'no'],
        ['REGEXP_REPLACE(s, pattern, to)', 'Regex replace', 'REGEXP_REPLACE(phone, \'[^0-9]\', \'\')', 'no'],
        ['s ~ pattern / REGEXP_LIKE', 'True if the regex matches', 'url ~ \'utm_medium=cpc\'', 'no'],
        ['LPAD(s, n, c) / RPAD', 'Pads to length n', 'LPAD(week::text, 2, \'0\')', 'no'],
        ['INITCAP(s)', 'Capitalises each word', 'INITCAP(city)', 'no']
      ],
      notes: [
        'To pull a UTM value out of a URL in Redshift, combine SPLIT_PART twice: `SPLIT_PART(SPLIT_PART(url, \'utm_source=\', 2), \'&\', 1)`.'
      ] },
    { id: 'math', title: 'Math and type conversion',
      intro: 'Rates, CAC and ROAS live or die on division and rounding.',
      rows: [
        ['ROUND(x, n)', 'Rounds to n decimals', 'ROUND(100.0 * clicks / impressions, 2)', 'yes'],
        ['CEIL(x) / FLOOR(x)', 'Rounds up / down to a whole number', 'FLOOR(DATEDIFF(\'day\', signup_date, booking_date) / 7)', 'yes'],
        ['TRUNC(x, n)', 'Cuts decimals without rounding', 'TRUNC(cac, 0)', 'CAST(x AS INTEGER)'],
        ['ABS(x)', 'Absolute value', 'ABS(actual - forecast)', 'yes'],
        ['SIGN(x)', '-1, 0 or 1', 'SIGN(mom_change)', 'yes'],
        ['POWER(x, n) / SQRT(x)', 'Powers and roots; used in standard errors', 'SQRT(p * (1 - p) / n)', 'yes'],
        ['LN(x) / LOG(x) / EXP(x)', 'Natural log, base-10 log, e to the x', 'LN(spend)', 'LOG10 only'],
        ['MOD(a, b) / a % b', 'Remainder', 'user_id % 10 = 0', '%'],
        ['CAST(x AS type)', 'Converts type: INTEGER, DECIMAL(12,2), VARCHAR, DATE', 'CAST(revenue AS DECIMAL(12,2))', 'yes'],
        ['x::type', 'Postgres/Redshift shorthand for CAST', 'clicks::float', 'CAST'],
        ['TO_NUMBER(s, format)', 'Parses text into a number', 'TO_NUMBER(\'1,250\', \'9,999\')', 'no'],
        ['RANDOM()', 'Random number from 0 to 1', 'ORDER BY RANDOM() LIMIT 100', 'RANDOM() returns a big integer']
      ],
      notes: [
        '**Integer division truncates:** `7 / 2 = 3` in Redshift, Postgres and SQLite. Write `100.0 * a / NULLIF(b, 0)` or cast one side, `a::float / b`. BigQuery\'s `/` always returns a decimal, and `SAFE_DIVIDE(a, b)` returns NULL on zero.'
      ] },
    { id: 'clauses', title: 'Clauses and operators',
      intro: 'These aren\'t functions, but they shape almost every query you\'ll write in a test.',
      rows: [
        ['WITH name AS (…)', 'Names a step (CTE) you can query like a table', 'WITH per_user AS (SELECT …) SELECT … FROM per_user', 'yes'],
        ['INNER JOIN', 'Keeps only rows that match on both sides', 'FROM bookings b JOIN users u ON u.user_id = b.user_id', 'yes'],
        ['LEFT JOIN', 'Keeps every left row; NULLs where no match. Right-table filters belong in ON', 'LEFT JOIN bookings b ON b.user_id = u.user_id AND b.status = \'completed\'', 'yes'],
        ['FULL OUTER JOIN', 'Keeps all rows from both sides', 'Reconcile platform vs GA4 campaigns', 'yes'],
        ['CROSS JOIN', 'Every combination; builds date × channel grids', 'FROM months CROSS JOIN channels', 'yes'],
        ['EXISTS (subquery) / NOT EXISTS', 'True if the subquery returns any row; NULL-safe anti-join', 'WHERE NOT EXISTS (SELECT 1 FROM bookings b WHERE b.user_id = u.user_id)', 'yes'],
        ['IN (…) / NOT IN (…)', 'Value in a list or subquery. NOT IN breaks on NULLs', 'channel IN (\'paid_search\', \'paid_social\')', 'yes'],
        ['BETWEEN a AND b', 'Inclusive on both ends', 'DATEDIFF(\'day\', a, b) BETWEEN 0 AND 30', 'yes'],
        ['UNION ALL / UNION', 'Stacks results; UNION also removes duplicates (slower)', 'Combine Google and Meta spend tables', 'yes'],
        ['INTERSECT / EXCEPT (MINUS)', 'Rows in both / in the first only', 'Users emailed EXCEPT users who opened', 'EXCEPT'],
        ['DISTINCT', 'Removes duplicate rows', 'SELECT DISTINCT user_id FROM bookings', 'yes'],
        ['GROUP BY … HAVING …', 'Groups rows, then filters groups', 'HAVING COUNT(*) > 1', 'yes'],
        ['GROUP BY ROLLUP(a, b)', 'Adds subtotal and grand-total rows', 'GROUP BY ROLLUP(channel, country)', 'no'],
        ['ORDER BY … LIMIT n / TOP n', 'Sorts, then keeps n rows', 'ORDER BY revenue DESC LIMIT 10', 'LIMIT'],
        ['QUALIFY', 'Filters on a window result without a CTE', 'QUALIFY ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY ts) = 1', 'no'],
        ['PIVOT', 'Turns row values into columns', 'PIVOT (SUM(spend) FOR channel IN (\'paid_search\', \'paid_social\'))', 'conditional aggregation']
      ],
      notes: [
        '**Order SQL runs in:** FROM/JOIN → WHERE → GROUP BY → HAVING → SELECT (windows) → DISTINCT → ORDER BY → LIMIT. That\'s why a SELECT alias can\'t be used in WHERE.'
      ] }
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = FUNCTIONS; else root.FUNCTIONS = FUNCTIONS;
})(this);
