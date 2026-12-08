// Runs every v2 (SQL for Martech) reference solution on the generated dataset with DuckDB.
// Fails if a solution errors or returns no rows.
import { DuckDBInstance } from '@duckdb/node-api';
import { createRequire } from 'module';
import fs from 'fs'; import os from 'os'; import path from 'path';
const require = createRequire(import.meta.url);
const M = require('../v2/data.js'), C = require('../v2/modules.js');

const plan = M.loadPlan(M.generate());
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'martech-'));
for (const f of plan.files) fs.writeFileSync(path.join(dir, f.name), f.text);
const db = await DuckDBInstance.create(':memory:'); const c = await db.connect();
await c.run(`SET file_search_path = '${dir}'`);
for (const s of plan.sql) await c.run(s);

let failed = 0;
const all = [...C.EXERCISES, C.CAPSTONE, { id: 'warm-up', title: 'Warm-up', sol: C.SETUP.warmup },
  ...C.MODULES[0].units.map(u => ({ id: 'ex ' + u.id, title: 'Lesson example: ' + u.title, sol: u.example }))];
for (const d of all) {
  try {
    const rows = (await c.runAndReadAll(M.bqUnnest(d.sol))).getRows().length;
    if (!rows) throw new Error('no rows returned');
    console.log(`ok   ${d.id.padEnd(7)} ${d.title} (${rows} rows)`);
  } catch (err) { failed++; console.log(`FAIL ${d.id.padEnd(7)} ${d.title}: ${err.message.split('\n')[0]}`); }
}
console.log(`\n${all.length - failed}/${all.length} v2 solutions pass`);
process.exit(failed ? 1 : 0);
