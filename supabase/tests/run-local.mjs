// Runs supabase/tests/database/*.test.sql against a small Postgres inside Node.
// Fast, and it needs no Docker. GitHub runs the same files on real Supabase.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { openDatabase } from './local-database.mjs';

const testsFolder = join(dirname(fileURLToPath(import.meta.url)), 'database');
const seed = readFileSync(join(testsFolder, '..', '..', 'seed.sql'), 'utf8');

const tests = readdirSync(testsFolder)
  .filter((name) => name.endsWith('.test.sql'))
  .sort();
if (tests.length === 0) throw new Error('No database tests found.');

let failed = 0;
let passed = 0;

for (const test of tests) {
  // A new database for each file, so one test cannot help or break another.
  const db = await openDatabase();
  // GitHub starts the database with the made-up settings in it, so we do the same.
  await db.exec(seed);
  try {
    const results = await db.exec(readFileSync(join(testsFolder, test), 'utf8'));
    const lines = results
      .flatMap((result) => result.rows.flatMap((row) => Object.values(row)))
      .filter((value) => typeof value === 'string')
      .flatMap((value) => value.split('\n'));

    const planned = Number(/^1\.\.(\d+)/.exec(lines.find((line) => /^1\.\./.test(line)))?.[1]);
    const ok = lines.filter((line) => /^ok \d+/.test(line)).length;
    const bad = lines.filter((line) => /^not ok/.test(line) || /^#/.test(line));
    passed += ok;
    if (bad.length > 0 || ok !== planned) {
      failed += 1;
      console.error(`FAIL ${test}: ${ok} of ${planned} passed\n${bad.join('\n')}`);
    } else {
      console.log(`ok   ${test}: ${ok} checks`);
    }
  } catch (error) {
    failed += 1;
    console.error(`FAIL ${test}: ${error.message}`);
  } finally {
    await db.close();
  }
}

// The same reading of every function as `supabase db lint` on GitHub.
const db = await openDatabase();
await db.exec('create extension plpgsql_check');
const { rows: remarks } = await db.query(`
  select fn.oid::regprocedure::text as name, remark.lineno, remark.level, remark.message, remark.detail
  from pg_proc fn
  join pg_language language on language.oid = fn.prolang and language.lanname = 'plpgsql'
  cross join lateral plpgsql_check_function_tb(fn.oid, fatal_errors => false) remark
  where fn.pronamespace::regnamespace::text in ('app', 'api')
    and fn.prorettype <> 'trigger'::regtype
  order by 1, 2`);
await db.close();
for (const { name, lineno, level, message, detail } of remarks) {
  console.error(`FAIL ${name} line ${lineno}: ${level}, ${message}. ${detail ?? ''}`);
}
if (remarks.length > 0) failed += 1;

console.log(`${passed} database checks passed, ${failed} failed.`);
process.exit(failed > 0 ? 1 : 0);
