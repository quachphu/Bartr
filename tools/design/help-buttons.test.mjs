// A help text that names a button must name a button that exists.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const source = new URL('../../apps/mobile/src/', import.meta.url);
const read = (/** @type {string} */ name) => readFileSync(new URL(name, source), 'utf8');

test('every button that the help names is in the app', () => {
  const help = 'features/help/answers.ts';
  const named = [...read(help).matchAll(/“([^”]+)”/g)].map(([, name]) => name);
  const app = readdirSync(source, { recursive: true, encoding: 'utf8' })
    .filter((name) => /\.tsx?$/.test(name) && name !== help)
    .map(read)
    .join('\n');
  assert.ok(named.length > 0);
  assert.deepEqual(
    named.filter((name) => !app.includes(`"${name}"`) && !app.includes(`'${name}'`)),
    [],
  );
});
