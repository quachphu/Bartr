import type { MoneyLine, SaleLine } from '@/lib/backend';
import { amountWords, saleSteps, stateWords, forWords, titleOf } from '@/lib/payment-words';

const line = (kind: MoneyLine['kind'], state: MoneyLine['state'], cents = 0) =>
  ({ kind, state, cents }) as MoneyLine;

test('money that comes has a plus, money that goes has a real minus sign', () => {
  expect(amountWords(2500)).toBe('+$25.00');
  expect(amountWords(-2850)).toBe('−$28.50');
});

test('each state has one short word, and nothing is called "received" too early', () => {
  expect(stateWords(line('sold', 'soon'))).toBe('Not ready yet');
  expect(stateWords(line('sold', 'paused'))).toBe('Waiting');
  expect(stateWords(line('sold', 'review'))).toBe('Under review');
  expect(stateWords(line('sold', 'ready'))).toBe('Received');
  expect(stateWords(line('bought', 'held'))).toBe('Card hold');
  expect(stateWords(line('bought', 'paid'))).toBe('Paid');
  expect(stateWords(line('withdrawal', 'sending'))).toBe('On its way');
  expect(stateWords(line('withdrawal', 'paid'))).toBe('Sent');
  expect(stateWords(line('withdrawal', 'returned'))).toBe('Returned');
  expect(stateWords(line('sold', 'dispute'))).toBe('Bank review');
  expect(stateWords(line('refund', 'sending'))).toBe('Started');
  expect(stateWords(line('refund', 'done'))).toBe('Started');
  expect(stateWords(line('refund', 'returned'))).toBe('Returned');
  expect(stateWords(line('refund', 'settled'))).toBe('Complete');
  expect(stateWords(line('back', 'open'))).toBe('Still open');
  expect(stateWords(line('back', 'done'))).toBe('Taken back');
});

const april = (day: number, hour = 13) => new Date(2027, 3, day, hour).toISOString();
const sold = (changes: Partial<SaleLine>) =>
  ({
    kind: 'sold',
    state: 'soon',
    name: 'Daniel',
    began_at: april(10),
    confirmed_at: april(13),
    report_until: april(14),
    ready_at: april(15),
    ...changes,
  }) as SaleLine;
const titles = (line: SaleLine, day: number) =>
  saleSteps(line, new Date(april(day, 14)).getTime()).map(
    ({ title, state }) => `${title}: ${state}`,
  );

test('the steps of a sale never say that money is there before it is', () => {
  expect(titles(sold({}), 13)).toEqual([
    'Daniel confirmed the payment: done',
    'Both students confirmed: done',
    'Time to report a problem: now',
    'Ready to withdraw: next',
  ]);
  expect(titles(sold({}), 14).at(-1)).toBe('Ready to withdraw: now');
  expect(titles(sold({ state: 'ready' }), 16)).toHaveLength(3);
  expect(titles(sold({ state: 'ready' }), 16).at(-1)).toBe('Added to your earnings: done');
  const waiting = saleSteps(sold({ state: 'paused' }), new Date(april(14, 14)).getTime());
  expect(waiting.at(-1)?.text).toBe('After Stripe can pay you again');
  const late = saleSteps(sold({ name: null, ready_at: null }), new Date(april(14, 14)).getTime());
  expect(late[0]?.title).toBe('The buyer confirmed the payment');
  expect(late.at(-1)?.text).toBe('When the card money arrives');
});

test('a loan says what each amount is for', () => {
  const loan = (changes: Partial<SaleLine>) => sold({ title: 'Linen blazer', ...changes });
  expect(titleOf(loan({ part: null }))).toBe('Linen blazer');
  expect(titleOf(loan({ part: 'price' }))).toBe('Loan: Linen blazer');
  expect(titleOf(loan({ part: 'hold', state: 'held' }))).toBe('Card hold: Linen blazer');
  expect(titleOf(loan({ part: 'hold', state: 'paid' }))).toBe('Damage or loss: Linen blazer');
  expect(titleOf(loan({ part: 'later' }))).toBe('Damage or loss: Linen blazer');
  expect(forWords(loan({ part: null }))).toBe('Linen blazer, sold to Daniel');
  expect(forWords(loan({ part: 'price' }))).toBe('Linen blazer, lent to Daniel');
  expect(forWords(loan({ part: 'later', name: null }))).toBe('Linen blazer, lent to a student');
});

test('the lender waits only for the card money, and damage has its own steps', () => {
  const now = { report_until: april(13), confirmed_at: april(13) };
  expect(titles(sold({ part: 'price', ...now }), 13)).toEqual([
    'Daniel confirmed the payment: done',
    'You both confirmed the pickup: done',
    'Ready to withdraw: now',
  ]);
  expect(titles(sold({ part: 'hold', ...now }), 20)).toEqual([
    'An amount for damage or loss was charged: done',
    'Ready to withdraw: now',
  ]);
});
