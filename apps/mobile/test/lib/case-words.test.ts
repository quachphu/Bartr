import { answerOf, findAnswers, helpTopics } from '@bartr/content';
import type { Case } from '@/lib/backend';
import { aboutWords } from '@/lib/case-words';

const one = {
  ...{ id: 'c', number: 'P-1001', kind: 'problem', reason: 'no_show', words: '', is_mine: true },
  ...{ state: 'open', created_at: '', exchange_id: 'e', asks_other: true, answer_by: '' },
  ...{ can_answer: false, answer: null, agrees: null, answered_at: null, closed_at: null },
  ...{ took_action: null, outcome: null, asked_cents: null, other: null, item: null },
} as const satisfies Case;
const item = {
  ...{ id: 'i', title: 'Camel coat', size: 'S', size_is_estimate: false },
  ...{ condition: 'Good', photo: null },
} as const;

test('a case says in a few words what it is about', () => {
  expect(aboutWords(one)).toBe('The other student did not arrive');
  expect(aboutWords({ ...one, reason: 'damaged', item })).toBe('The item is damaged: Camel coat');
  expect(aboutWords({ ...one, kind: 'report', reason: 'stolen' })).toBe('Copied or stolen item');
  expect(aboutWords({ ...one, kind: 'loan', reason: 'stain', item })).toBe(
    'Stain or smell: Camel coat',
  );
  expect(aboutWords({ ...one, kind: 'loan', reason: 'missing', item })).toBe(
    'Missing item: Camel coat',
  );
  expect(aboutWords({ ...one, kind: 'help', reason: 'account' })).toBe('My account');
  expect(aboutWords({ ...one, kind: 'data', reason: 'full_name' })).toBe('Correct: Full name');
  expect(aboutWords({ ...one, kind: 'data', reason: 'copy' })).toBe('A copy of my data');
  expect(aboutWords({ ...one, kind: 'review', reason: 'paused' })).toBe('My paused account');
  expect(aboutWords({ ...one, kind: 'image', reason: 'image' })).toBe('Private image');
});

test('help finds an answer with every word of the search, in any order', () => {
  const on = { paid_deals: true, borrowing: true };
  const ids = (search: string, switches = on) =>
    findAnswers(search, switches).flatMap(({ answers }) => Object.keys(answers));
  expect(findAnswers('', on)).toEqual(helpTopics);
  // While money or borrowing is switched off, nobody reads about it.
  expect(ids('card hold')).toEqual(expect.arrayContaining(['card-hold', 'borrow']));
  expect(ids('card hold', { paid_deals: false, borrowing: false })).toEqual([]);
  expect(ids('  ARRIVE student ')).toContain('missed');
  expect(ids('zebra')).toEqual([]);
  // The safety center links to these two.
  expect(answerOf('report')).toBeDefined();
  expect(answerOf('block')).toBeDefined();
  expect(answerOf('nothing')).toBeUndefined();
});
