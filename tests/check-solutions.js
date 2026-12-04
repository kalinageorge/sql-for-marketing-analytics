// Runs every exercise's reference solution against the generated dataset.
// Fails if any solution errors or returns no rows.
const initSqlJs = require('../vendor/sql-asm.js');
const C = require('../course.js');

initSqlJs().then(SQL => {
  const db = C.buildDB(SQL);
  let failed = 0;
  for (const e of C.EX) {
    try {
      const r = db.exec(e.sol);
      const rows = r.length ? r[r.length - 1].values.length : 0;
      if (!rows) throw new Error('no rows returned');
      console.log(`ok   ${e.id.padEnd(5)} ${e.title} (${rows} rows)`);
    } catch (err) {
      failed++;
      console.log(`FAIL ${e.id.padEnd(5)} ${e.title}: ${err.message}`);
    }
  }
  console.log(`\n${C.EX.length - failed}/${C.EX.length} solutions pass`);
  process.exit(failed ? 1 : 0);
});
