// Runs supabase/tests/database/*.test.sql against a small Postgres inside Node.
// Fast, and it needs no Docker. GitHub runs the same files on real Supabase.
// `npm run test:db -- ledger` runs only the files with this word in the name.
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { readdirSync, readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { openDatabase } from './local-database.mjs';

const testsFolder = join(dirname(fileURLToPath(import.meta.url)), 'database');
/** Not a test file: the same reading of every function as `supabase db lint` on GitHub. */
const readFunctions = 'every function';

if (process.send) {
  process.on('message', async (test) => {
    process.send(test === readFunctions ? await lint() : await run(test));
  });
} else await main();

async function main() {
  const filter = process.argv[2] ?? '';
  const tests = readdirSync(testsFolder)
    .filter((name) => name.endsWith('.test.sql') && name.includes(filter))
    .sort();
  if (tests.length === 0) throw new Error('No database tests found.');

  const waiting = [...tests, readFunctions];
  let passed = 0;
  let failed = 0;
  // Each group has its own process, and each file its own database. Half of the computer stays free.
  // Not threads: Node 24 can crash when two threads run a database (github.com/nodejs/node/issues/67556).
  const groups = Math.min(waiting.length, 4, Math.ceil(availableParallelism() / 2));
  await Promise.all(
    Array.from({ length: groups }, async () => {
      const worker = fork(fileURLToPath(import.meta.url));
      // A process that stops early must fail the run, and never let it wait for ever.
      const stopped = once(worker, 'exit').then(([code, signal]) => {
        throw new Error(`A group of database tests stopped early: ${signal ?? code}`);
      });
      stopped.catch(() => {});
      for (let test = waiting.shift(); test; test = waiting.shift()) {
        worker.send(test);
        const [result] = await Promise.race([once(worker, 'message'), stopped]);
        passed += result.passed;
        if (result.problem) failed += 1;
        console.log(result.problem ? `FAIL ${test}: ${result.problem}` : `ok   ${test}`);
      }
      worker.disconnect();
    }),
  );
  console.log(`${passed} database checks passed, ${failed} failed.`);
  if (failed > 0) process.exitCode = 1;
}

/** @param {string} test */
async function run(test) {
  // A new database for each file, so one test cannot help or break another.
  const db = await openDatabase();
  // GitHub starts the database with the made-up settings in it, so we do the same.
  await db.exec(readFileSync(join(testsFolder, '..', '..', 'seed.sql'), 'utf8'));
  try {
    const results = await db.exec(readFileSync(join(testsFolder, test), 'utf8'));
    const lines = results
      .flatMap((result) => result.rows.flatMap((row) => Object.values(row)))
      .filter((value) => typeof value === 'string')
      .flatMap((value) => value.split('\n'));

    const planned = Number(/^1\.\.(\d+)/.exec(lines.find((line) => /^1\.\./.test(line)))?.[1]);
    const passed = lines.filter((line) => /^ok \d+/.test(line)).length;
    const bad = lines.filter((line) => /^not ok/.test(line) || /^#/.test(line));
    const isGood = bad.length === 0 && passed === planned;
    return {
      passed,
      problem: isGood ? null : `${passed} of ${planned} passed\n${bad.join('\n')}`,
    };
  } catch (error) {
    return { passed: 0, problem: error.message };
  } finally {
    await db.close();
  }
}

async function lint() {
  const db = await openDatabase();
  await db.exec('create extension plpgsql_check');
  const { rows } = await db.query(`
    select fn.oid::regprocedure::text as name, remark.lineno, remark.level, remark.message, remark.detail
    from pg_proc fn
    join pg_language language on language.oid = fn.prolang and language.lanname = 'plpgsql'
    cross join lateral plpgsql_check_function_tb(fn.oid, fatal_errors => false) remark
    where fn.pronamespace::regnamespace::text in ('app', 'api')
      and fn.prorettype <> 'trigger'::regtype
    order by 1, 2`);
  await db.close();
  return {
    passed: 0,
    problem: rows
      .map(
        (row) =>
          `${row.name} line ${row.lineno}: ${row.level}, ${row.message}. ${row.detail ?? ''}`,
      )
      .join('\n'),
  };
}
