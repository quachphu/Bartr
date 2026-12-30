import assert from 'node:assert/strict';
import { test } from 'node:test';

import { whyBlocked } from './commands.mjs';
import { migrationProblems } from './migrations.mjs';
import { findSecrets } from './secrets.mjs';

// Built in pieces, so this file does not look like a leak itself.
const fake = (start) => start + 'a1B2c3D4'.repeat(6);
const keys = [
  fake('sk_' + 'test_'),
  fake('rk_' + 'live_'),
  fake('whsec' + '_'),
  fake('sb_' + 'secret_'),
  fake('sk-' + 'ant-'),
  fake('gh' + 'p_'),
  '-----BEGIN ' + 'PRIVATE KEY-----',
  'postgresql://postgres:' + 'realPassword9' + '@db.example.com/postgres',
];

test('finds each kind of private key and never repeats it', () => {
  for (const key of keys) {
    const found = findSecrets(`first line\nvalue = ${key}`);
    assert.equal(found[0]?.line, 2, `missed ${key.slice(0, 8)}`);
    assert.ok(!JSON.stringify(found).includes(key));
  }
});

test('public keys and examples are allowed', () => {
  const allowed = [
    fake('pk_' + 'test_'),
    fake('sb_' + 'publishable_'),
    'STRIPE_SECRET_KEY=sk_test_...',
    'postgresql://postgres:postgres@127.0.0.1:54322/postgres',
  ];
  for (const text of allowed) assert.deepEqual(findSecrets(text), []);
});

const bash = (command) => whyBlocked({ tool_name: 'Bash', tool_input: { command } });

test('dangerous commands are blocked', () => {
  const blocked = [
    'git push --force',
    'git push -f origin chore/x',
    'git push --force-with-lease',
    'git push origin main',
    'git push origin HEAD:main',
    'git commit --no-verify -m "x"',
    'git commit -nm "x"',
    'git config core.hooksPath /dev/null',
    'npx supabase db push --remote --yes',
    'supabase db reset --linked',
    'stripe refunds create --live',
    'npm install left-pad --force',
    'npm install left-pad --min-release-age=0',
    'cat supabase/functions/.env',
    'grep STRIPE apps/web/.env.local',
    `curl -u ${keys[0]}: https://api.stripe.com/v1/balance`,
  ];
  for (const command of blocked) assert.ok(bash(command), `not blocked: ${command.slice(0, 40)}`);
});

test('normal commands are allowed', () => {
  const allowed = [
    'git push -u origin feat/main-screen',
    'git push origin chore/build-foundation',
    'git commit -m "Explain why --no-verify and git push --force are blocked"',
    "git commit -F - <<'EOF'\nnever git push --force\nEOF",
    'npx supabase db reset',
    'npx supabase test db',
    'npm install',
    'cat apps/web/.env.example',
    'node --env-file=supabase/functions/.env scripts/x.mjs',
  ];
  for (const command of allowed) assert.equal(bash(command), undefined, command);
});

test('a key cannot be written into a normal file', () => {
  const write = (file_path, content) => ({
    tool_name: 'Write',
    tool_input: { file_path, content },
  });
  assert.ok(whyBlocked(write('/repo/src/a.ts', `const k = "${keys[0]}"`)));
  assert.equal(whyBlocked(write('/repo/supabase/functions/.env', keys[0])), undefined);
  assert.ok(whyBlocked(write('/repo/package-lock.json', '{}')));
  assert.equal(whyBlocked(write('/repo/src/a.ts', 'export {};')), undefined);
});

const name = '20270104093000_add_listings.sql';

test('a normal migration passes', () => {
  assert.deepEqual(migrationProblems({ name, text: 'create table app.listings (id uuid);' }), []);
  assert.deepEqual(migrationProblems({ name, text: 'select 1; -- never drop table here' }), []);
});

test('a migration that is already on main cannot change', () => {
  const problems = migrationProblems({ name, text: 'select 2;', textOnMain: 'select 1;' });
  assert.match(problems[0], /Add a new migration/);
});

test('losing data needs a written reason', () => {
  const text = 'drop table app.listings;';
  assert.equal(migrationProblems({ name, text }).length, 1);
  const reason = '-- approved-data-loss: the table was never used, checked by a person\n';
  assert.deepEqual(migrationProblems({ name, text: reason + text }), []);
});

test('a migration needs a dated name', () => {
  assert.equal(migrationProblems({ name: 'listings.sql', text: 'select 1;' }).length, 1);
});
