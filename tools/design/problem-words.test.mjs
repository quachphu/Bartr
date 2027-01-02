// Every short error word of the backend must be explained in the app, or have a reason here. Without this check a
// student would only read "Something went wrong".
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('../../', import.meta.url).pathname;
const read = (file) => readFileSync(root + file, 'utf8');

const reasons = {
  'the form asks for it before anything is sent': [
    ...['first_name_missing', 'last_name_missing', 'name_too_long', 'about_too_long'],
    ...['title_missing', 'type_missing', 'size_missing', 'color_missing', 'condition_missing'],
    ...['way_missing', 'promise_missing', 'preferences_invalid', 'filters_invalid'],
  ],
  'the page for the email or the code explains it with its own words': [
    ...['not_a_school_email', 'campus_not_open', 'email_not_confirmed', 'not_joined'],
  ],
  'the app sends the photos again by itself': ['photo_unknown'],
  'only the website can get it': [
    ...['too_many_requests', 'request_invalid', 'too_many_applications', 'application_invalid'],
  ],
  'only a person of our team can get it, in the SQL editor': [
    ...['nothing_to_refund', 'refund_too_large', 'refund_just_made', 'dispute_open'],
    ...['nothing_to_decide', 'use_decide_loan'],
  ],
  'only our own server can get it': [
    ...['ledger_is_final', 'entry_invalid', 'entry_not_zero', 'entry_changed', 'not_enough_money'],
    ...['amount_differs', 'charged_after_end', 'refund_unknown', 'payment_unknown'],
  ],
};

test('every error of the backend has plain words in the app', () => {
  const functions = new Map();
  for (const file of globSync('supabase/migrations/*.sql', { cwd: root }).sort()) {
    const found = read(file).matchAll(
      /create (?:or replace )?function ((?:app|api)\.\w+)\(.*?\n\$\$;/gs,
    );
    // A later migration replaces an older version of the same function.
    for (const [text, name] of found) functions.set(name, text);
  }
  const errors = new Set(
    [...functions].flatMap(([name, text]) => [
      ...[...text.matchAll(/raise exception '([a-z_]+)'/g)].map(([, word]) => word),
      // A function that ends in _stop answers with the word, and another one raises it.
      ...(name.endsWith('_stop')
        ? [...text.matchAll(/then '([a-z_]+)'/g)].map(([, word]) => word)
        : []),
    ]),
  );
  for (const [name, text] of functions) {
    const passed = [...text.matchAll(/raise exception '%', (\w+)/g)].map(([, word]) => word);
    assert.ok(
      passed.every((word) => word === 'stop'),
      `${name}: an error from a variable comes only from a function that ends in _stop`,
    );
  }
  assert.ok(errors.size > 60, 'the search for errors does not work any more');
  const words = new Set(
    [...read('apps/mobile/src/lib/problem-words.ts').matchAll(/^ {2}(\w+): \{/gm)].map(
      ([, word]) => word,
    ),
  );
  const silent = Object.values(reasons).flat();
  assert.deepEqual(
    [...errors].filter((word) => !words.has(word) && !silent.includes(word)),
    [],
    'please explain these in problem-words.ts',
  );
  assert.deepEqual(
    silent.filter((word) => !errors.has(word) || words.has(word)),
    [],
    'these reasons are not needed any more',
  );
});
