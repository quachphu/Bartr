import assert from 'node:assert/strict';
import { test } from 'node:test';

import { contactEmail, helpTopics, isPolicy, policies } from '../src/index.ts';

const all = JSON.stringify([helpTopics, policies]);

test('only the three documents exist', () => {
  assert.deepEqual(Object.keys(policies), ['terms', 'guidelines', 'privacy']);
  assert.ok(isPolicy('terms'));
  assert.ok(!isPolicy('toString'));
});

test('a question appears once, so a link always finds the right answer', () => {
  const names = helpTopics.flatMap(({ answers }) => Object.keys(answers));
  assert.equal(new Set(names).size, names.length);
});

test('no text uses a word that promises too much, or shows an amount of money', () => {
  assert.doesNotMatch(all, /escrow|guarantee|insurance|verified identity|payout/i);
  assert.doesNotMatch(all, /\$\d|\d%/);
  assert.match(contactEmail, /@bartrinc\.com$/);
});
