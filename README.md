# SQL for Marketing Analytics

Helping you learn and refresh SQL skills for marketing analytics purposes.

A free, open-source study app with short lessons, a cheat-sheet booklet and 22 graded exercises. The SQL runs in your browser, so there's nothing to install and no server. It works offline once loaded and can be installed as an app on your phone or desktop.

Made by [LadyDebug_](https://ladydebug.cc).

## What's inside

**Course: 7 lessons, 22 exercises**

1. Filter and sort: date ranges, NULLs
2. Aggregate: GROUP BY, HAVING, conditional aggregation
3. Join: LEFT vs INNER, anti-joins, fan-out, duplicates
4. Build in steps with CTEs
5. Window functions: ROW_NUMBER, RANK, LAG, running totals
6. Dates, cohorts and growth: month-over-month, cohort retention
7. Marketing analytics patterns: CAC, 90-day payback, experiment readouts, email funnels

Each exercise has a hint and a reference solution. **Run and check** compares your result with the expected one and tells you what's off, for example the wrong row count, the wrong order, or values that differ.

**Booklet.** A one-page refresher on:
- the order SQL runs in
- NULL traps
- joins
- window functions
- Redshift-style date functions
- 12 query patterns to know by heart
- a checklist for live SQL tests

**Functions.** A searchable cheat sheet of about 90 SQL functions and clauses, grouped as:
- aggregate
- window
- conditional and NULL
- date and time
- string
- math and type conversion
- clauses and operators

Each entry says what it does and gives one example. It also shows whether it runs in this app, and if not, the spelling to use instead. Syntax follows Redshift/Postgres, with BigQuery differences noted. The data lives in `functions.js`.

**Sandbox.** A free editor and a description of each table.

## v2: SQL for Martech

A step-by-step course in [`v2/`](v2/), live at https://ladydebug.cc/learn-sql/v2/. It has three modules and a timed capstone, all built on GA4, CRM and ad data:

| Module | Level | What you do |
| --- | --- | --- |
| 1. Refresh the essentials | Beginner | 9 short lessons (SELECT and filters, totals, safe ratios, CASE and COALESCE, dates, joins, CTEs, window functions, GA4 event_params). Each has a runnable example and 1 or 2 exercises (15 in all). |
| 2. Everyday tasks | Intermediate | 7 common requests: KPI report, week-over-week spend, funnel, landing pages, lead-to-opportunity rate, repeat-purchase cohorts, page paths. Each comes with a step-by-step plan. |
| 3. Real-life edge cases | Advanced | 6 messy cases: duplicate and test orders, bots and internal traffic, hand-tagged UTMs, time zones in rolling ROAS, join fan-out, attribution models. Then a 45-minute capstone. |

How it works:
- **Engine.** SQL runs on DuckDB in the browser, which accepts most BigQuery syntax: `UNNEST(event_params) AS p`, `SAFE_DIVIDE`, `QUALIFY`, `PARSE_DATE`, `TIMESTAMP_MICROS`.
- **Data.** A fictional coffee roaster with a GA4 export (nested `event_params`, `items` and `_table_suffix` with intraday rows), `ad_spend`, `crm_leads` and `crm_opportunities`.
- **Teaching.** Hints come in steps, the reference answer unlocks after a try, and exercises in Modules 2 and 3 end with a trap question.
- **Notebook.** Exports your snippets and trap answers as Markdown.
- **Real data.** Some exercises include a "Run it for real" query for Google's public GA4 sample in BigQuery.

The first visit downloads the DuckDB WebAssembly engine (about 8 MB) from jsDelivr.

## The practice dataset

The dataset is a made-up pet-sitting marketplace, generated in the browser from a fixed seed so everyone gets the same numbers.

| Table | What it holds |
| --- | --- |
| `users` | 2,400 customers with signup date, country, acquisition channel and platform |
| `bookings` | ~3,600 bookings with service, value and status (completed / cancelled) |
| `email_sends` | Win-back and newsletter emails with opens and clicks. A few duplicate rows are included on purpose |
| `experiment_assignments` | A win-back holdout test: treatment vs control |
| `marketing_spend` | Daily paid search and paid social spend, clicks and impressions by country |

## SQL dialect

The engine is SQLite (via [sql.js](https://github.com/sql-js/sql.js)). Three Redshift-style date functions are added so the habits you practise carry over to warehouse SQL:

```sql
DATE_TRUNC('month', signup_date)
DATEDIFF('day', signup_date, booking_date)
DATEADD('day', 60, assigned_date)
```

A `MEDIAN()` aggregate is also available. Postgres/Redshift-only syntax such as `::date`, `ILIKE` and `EXTRACT` won't run here.

## Run it locally

Any static file server works:

```bash
git clone https://github.com/kalinageorge/sql-for-marketing-analytics.git
cd sql-for-marketing-analytics
npx serve .        # or: python3 -m http.server
```

Then open the address it prints. Opening `index.html` directly from disk also works, without offline mode.

## Tests

`npm test` runs every reference solution for both courses (v1 on SQLite, v2 on DuckDB) and fails if one breaks. Run `npm install` first. The GitHub Actions workflow runs this on every push, then deploys the site to GitHub Pages.

## Contributing

Ideas and new exercises are welcome. Open an issue or a pull request. Exercises live in `course.js`. Each one has a prompt, a hint, a reference solution, and a flag for whether row order matters.

## License

The code and course content are MIT licensed. The LadyDebug_ brand assets in `assets/` are not; see [LICENSE](LICENSE) for details.
