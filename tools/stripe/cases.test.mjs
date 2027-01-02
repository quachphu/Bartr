// "A case without a test is not done." Every number in docs/engineering/stripe-cases.md names its tests in
// cases.json, or says why there is none. So nobody can forget a case or keep a test name that is gone.
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (/** @type {string} */ name) => readFileSync(new URL(name, import.meta.url), 'utf8');
/** @type {Record<string, string | string[]>} */
const cases = JSON.parse(read('cases.json'));
const numbers = [...read('../../docs/engineering/stripe-cases.md').matchAll(/^\| (\d+) +\|/gm)].map(
  ([, number]) => number,
);
const root = new URL('../../', import.meta.url).pathname;
const tests = globSync(
  [
    'supabase/tests/database/*.sql',
    'supabase/functions/tests/*.ts',
    'tools/stripe/test-*.mjs',
    'apps/mobile/e2e/*.spec.ts',
    'apps/mobile/test/**/*.tsx',
  ],
  { cwd: root },
)
  .map((name) => readFileSync(root + name, 'utf8'))
  .join('\n')
  // In SQL, one ' inside a name is written as two.
  .replaceAll("''", "'");

test('every Stripe case has a test, or a reason', () => {
  assert.deepEqual(
    Object.keys(cases),
    [...new Set(numbers)].sort((a, b) => Number(a) - Number(b)),
  );
  for (const [number, proof] of Object.entries(cases)) {
    assert.ok(proof.length > 0, `case ${number} is empty`);
  }
});

test('every named test exists', () => {
  const gone = Object.entries(cases).flatMap(([number, proof]) =>
    Array.isArray(proof)
      ? proof.filter((name) => !tests.includes(`'${name}'`)).map((name) => `${number}: ${name}`)
      : [],
  );
  assert.deepEqual(gone, []);
});

test('every command of the runbook names something that exists in the database', () => {
  const runbook = readFileSync(`${root}docs/engineering/payments-runbook.md`, 'utf8');
  const migrations = globSync('supabase/migrations/*.sql', { cwd: root })
    .map((file) => readFileSync(root + file, 'utf8'))
    .join('\n');
  const names = new Set([...runbook.matchAll(/\bapp\.(\w+)/g)].map(([, name]) => name));
  assert.ok(names.size > 10, 'the search for commands does not work any more');
  assert.deepEqual(
    [...names].filter(
      (name) => !new RegExp(`create (table|function) app\\.${name}\\b`).test(migrations),
    ),
    [],
  );
});
