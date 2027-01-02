import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import ts from 'typescript';

const folder = new URL('../../supabase/', import.meta.url);

test('every server function says if it needs a login, and only known ones do not', () => {
  const text = readFileSync(new URL('config.jsonc', folder), 'utf8');
  const { functions } = ts.parseConfigFileTextToJson('config.jsonc', text).config;
  const built = readdirSync(new URL('functions/', folder), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !['_shared', 'tests'].includes(entry.name))
    .map(({ name }) => name)
    .sort();
  assert.deepEqual(Object.keys(functions).sort(), built);
  // Each of these checks something else: a signature of Stripe, a secret, or the code from an email.
  // `applications` only takes a form and never shows one.
  const open = built.filter((name) => functions[name].verify_jwt !== true);
  assert.deepEqual(open, [
    'applications',
    'delete-account',
    'stripe-thin-webhook',
    'stripe-webhook',
    'worker',
  ]);
});
