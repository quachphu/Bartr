import { answerOf, findAnswers, helpTopics } from '@/features/help/answers';
import type { Case } from '@/lib/backend';
import { aboutWords } from '@/lib/case-words';

const one = {
  ...{ id: 'c', number: 'P-1001', kind: 'problem', reason: 'no_show', words: '', is_mine: true },
  ...{ state: 'open', created_at: '', exchange_id: 'e', asks_other: true, answer_by: '' },
  ...{ can_answer: false, answer: null, agrees: null, answered_at: null, closed_at: null },
  ...{ took_action: null, outcome: null, other: null, item: null },
} as const satisfies Case;
const item = {
  ...{ id: 'i', title: 'Camel coat', size: 'S', size_is_estimate: false },
  ...{ condition: 'Good', photo: null },
} as const;

test('a case says in a few words what it is about', () => {
  expect(aboutWords(one)).toBe('The other student did not arrive');
  expect(aboutWords({ ...one, reason: 'damaged', item })).toBe('The item is damaged: Camel coat');
  expect(aboutWords({ ...one, kind: 'report', reason: 'stolen' })).toBe('Copied or stolen item');
  expect(aboutWords({ ...one, kind: 'help', reason: 'account' })).toBe('My account');
  expect(aboutWords({ ...one, kind: 'data', reason: 'full_name' })).toBe('Correct: Full name');
  expect(aboutWords({ ...one, kind: 'data', reason: 'copy' })).toBe('A copy of my data');
  expect(aboutWords({ ...one, kind: 'review', reason: 'paused' })).toBe('My paused account');
  expect(aboutWords({ ...one, kind: 'image', reason: 'image' })).toBe('Private image');
});

test('help finds an answer with every word of the search, in any order', () => {
  expect(findAnswers('')).toEqual(helpTopics);
  expect(findAnswers('  ARRIVE student ').flatMap(({ answers }) => Object.keys(answers))).toContain(
    'missed',
  );
  expect(findAnswers('zebra')).toEqual([]);
  // The safety center links to these two.
  expect(answerOf('report')).toBeDefined();
  expect(answerOf('block')).toBeDefined();
  expect(answerOf('nothing')).toBeUndefined();
});
