// Runs supabase/tests/database/*.test.sql against a small Postgres inside Node.
// Fast, and it needs no Docker. GitHub runs the same files on real Supabase.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { PGlite } from '@electric-sql/pglite';
import { btree_gin } from '@electric-sql/pglite/contrib/btree_gin';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { pgtap } from '@electric-sql/pglite-pgtap';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsFolder = join(here, '..', 'migrations');
const testsFolder = join(here, 'database');
const sqlFiles = (folder, ending) =>
  readdirSync(folder)
    .filter((name) => name.endsWith(ending))
    .sort();

// Supabase makes these before our first migration runs.
const supabaseStart = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema extensions;
  grant usage on schema extensions to anon, authenticated, service_role;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  create function public.rls_auto_enable() returns event_trigger language plpgsql security definer
    set search_path = pg_catalog, pg_temp as $$ begin null; end; $$;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
`;

const migrations = sqlFiles(migrationsFolder, '.sql');
const tests = sqlFiles(testsFolder, '.test.sql');
if (tests.length === 0) throw new Error('No database tests found.');

let failed = 0;
let passed = 0;

for (const test of tests) {
  // A new database for each file, so one test cannot help or break another.
  const db = await PGlite.create({ extensions: { btree_gin, btree_gist, pgtap } });
  try {
    await db.exec(supabaseStart);
    for (const name of migrations) {
      await db.exec(readFileSync(join(migrationsFolder, name), 'utf8'));
    }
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

console.log(`${passed} database checks passed, ${failed} test files failed.`);
process.exit(failed > 0 ? 1 : 0);
