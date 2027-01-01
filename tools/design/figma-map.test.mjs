import assert from 'node:assert/strict';
import { test } from 'node:test';

import { problems } from './figma-map.mjs';
import map from './figma-map.json' with { type: 'json' };

const start = { 0.01: { name: 'Welcome', buttons: { Begin: '0.02' } } };

test('a button must lead to a screen that exists', () => {
  assert.deepEqual(problems(start), ['0.01 Welcome: "Begin" leads to 0.02, which does not exist']);
});

test('a screen must have a way out', () => {
  const found = problems({ ...start, 0.02: { name: 'Ways', buttons: {} } });
  assert.deepEqual(found, ['0.02 Ways: has no way out']);
});

test('a screen must be reachable, or say that it opens by itself', () => {
  const lost = { name: 'Lost', buttons: { Back: 'back' } };
  const whole = { 0.01: { name: 'Welcome', buttons: { Close: 'close' } } };
  assert.deepEqual(problems({ ...whole, 0.02: lost }), ['0.02 Lost: no button leads here']);
  assert.deepEqual(problems({ ...whole, 0.02: { ...lost, opensBy: 'state' } }), []);
});

test('the Figma prototype has no dead end', () => {
  assert.ok(Object.keys(map).length > 700);
  assert.deepEqual(problems(map), []);
});
