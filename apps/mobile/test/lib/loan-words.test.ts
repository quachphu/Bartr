import { dealGroups } from '@/lib/deal-rows';
import { dealWords, endWords, isHeld, meetStep, needsPayment } from '@/lib/exchange-words';
import { backIn, daysLeft, isNewLoan, loanStep, meetWindow, overdueWords } from '@/lib/loan-words';
import type { Exchange, MyExchanges } from '@/lib/backend';

import { at, borrowed, claim, lent, loanIs, plan, request } from '../loans';

const now = new Date('2027-04-16T10:00:00');
const list = (exchange: Exchange, moment = now) => {
  const groups = dealGroups({ offers: [], exchanges: [exchange] }, moment);
  return Object.entries(groups).flatMap(([group, rows]) =>
    rows.map(({ title, text, place }) => `${group} | ${title} | ${text} | ${place}`),
  );
};

test('the time of a loan in the words of a person', () => {
  const end = at('2027-04-18T18:00:00');
  expect(daysLeft(end, now)).toBe('2 days left');
  expect(daysLeft(end, new Date('2027-04-18T13:30:00'))).toBe('4 hours left');
  expect(backIn(end, now)).toBe('Return in 2 days');
  expect(backIn(end, new Date('2027-04-18T13:30:00'))).toBe('Return today');
  expect(overdueWords(end, new Date('2027-04-18T22:10:00'))).toBe('4 hours overdue');
  expect(overdueWords(end, new Date('2027-04-18T18:20:00'))).toBe('20 minutes overdue');
});

test('at the pickup: photos, the check, the card, then the code', () => {
  const ready = { ...borrowed.me, photos_ok: true };
  const checked = { ...ready, checked_at: 'x' };
  const held = { state: 'held', cents: 3000, until: null, asks_new: false } as const;
  const price = { item_cents: 400, fee_cents: 300, total_cents: 700, is_mine: true };
  const payment = { ...price, state: 'held', pay_until: '' } as const;
  expect(meetStep(borrowed)).toBe('photos');
  expect(meetStep(loanIs({}, { me: ready, them: ready }))).toBe('check');
  expect(meetStep(loanIs({}, { me: checked, them: ready }))).toBe('pay');
  // The card hold alone is not enough. The rental price and the service fee come with it.
  expect(meetStep(loanIs({ hold: held }, { me: checked, them: ready }))).toBe('pay');
  const paid = loanIs({ hold: held }, { me: checked, them: ready, payment });
  expect(meetStep(paid)).toBe('code');
  expect([isHeld(paid), isHeld(loanIs({ hold: held }))]).toEqual([true, false]);
  expect(meetStep(lent(loanIs({}, { me: ready, them: ready })))).toBe('code');
});

test('at the return there is no payment and no check, only photos and the code', () => {
  const back = loanIs({ state: 'borrowed', picked_up_at: at('2027-04-16T12:00:00') });
  expect(meetStep(back)).toBe('photos');
  expect(meetStep(back, true)).toBe('code');
  expect(meetStep(lent(back), true)).toBe('code');
});

test('a loan is never "free", and never asks for a payment before the pickup', () => {
  expect(dealWords(borrowed)).toBe('You pay $7.00 at the pickup');
  expect(dealWords(lent(borrowed))).toBe('You receive $4.00');
  expect(dealWords(lent(loanIs({ rental_cents: 0 })))).toBe('You ask for no rental price');
  expect(needsPayment(borrowed)).toBe(false);
});

test('which page a loan shows', () => {
  const back = { returned_at: at('2027-04-18T17:00:00') };
  expect(loanStep(borrowed.loan)).toBe('planned');
  expect(loanStep(loanIs({ state: 'borrowed' }).loan)).toBe('running');
  expect(loanStep(loanIs({ state: 'missing', case: claim }).loan)).toBe('missing');
  expect(loanStep(loanIs({ state: 'returned', ...back }).loan)).toBe('returned');
  expect(loanStep(loanIs({ state: 'reported', case: claim, ...back }).loan)).toBe('reported');
  expect(loanStep(loanIs({ state: 'complete' }).loan)).toBe('complete');
  const decided = {
    ...{ cents: 1200, words: 'A stain.', by_both: false, asked: false, can_ask: true },
    ...{ decided_at: at('2027-04-20T10:00:00'), review_until: at('2027-04-23T10:00:00') },
    is_open: false,
  };
  expect(loanStep(loanIs({ state: 'complete', decision: decided }).loan)).toBe('decided');
});

test('the list says what this student must do next', () => {
  const offers = (more: Partial<MyExchanges['offers'][number]>) =>
    dealGroups({ offers: [{ ...request, ...more }], exchanges: [] }, now);
  expect(offers({}).needsYou).toMatchObject([
    { title: 'Leila would like to borrow “Green dress”', text: 'April 16 to 18' },
  ]);
  expect(offers({ is_mine: true }).active).toMatchObject([{ text: 'Leila is deciding' }]);
  const idea = { first_day: '2027-04-26', last_day: '2027-04-28' };
  const other = { ...request, is_mine: true, loan: { ...request.loan!, idea } };
  expect(offers(other).needsYou).toMatchObject([
    { title: 'Leila suggests other days', text: 'April 26 to 28' },
  ]);

  expect(list(borrowed)).toEqual([
    'needsYou | Plan the pickup with Ana | Green dress | /exchanges/e',
  ]);
  const out = loanIs({ state: 'borrowed', picked_up_at: at('2027-04-16T09:00:00') });
  expect(list(out)).toEqual([
    'active | Green dress | Return it by Sunday, April 18, at 6:00 PM | /exchanges/e',
  ]);
  expect(list(lent(out))).toEqual([
    'active | Green dress | Leila returns it by Sunday, April 18, at 6:00 PM | /exchanges/e',
  ]);
  const today = { ...out, plan: { ...plan, starts_at: at('2027-04-16T11:00:00') } };
  expect(list(today)).toEqual([
    'needsYou | Meet Ana today at 11:00 AM | Library entrance | /exchanges/e',
  ]);
});

test('the list says it first when something is late, damaged or open', () => {
  const late = new Date('2027-04-18T22:10:00');
  const out = loanIs({ state: 'borrowed', is_overdue: true, picked_up_at: 'x' });
  expect(list(out, late)).toEqual([
    'needsYou | Please return “Green dress” | 4 hours overdue | /exchanges/e',
  ]);
  expect(list(lent(out), late)).toEqual(['active | Green dress | 4 hours overdue | /exchanges/e']);
  const back = loanIs({
    ...{ state: 'returned', picked_up_at: 'x', returned_at: 'x' },
    inspect_until: at('2027-04-20T17:00:00'),
  });
  expect(list(lent(back))).toEqual([
    'needsYou | Is “Green dress” in the same condition? | Until Tuesday, April 20, at 5:00 PM | /exchanges/e',
  ]);
  expect(list(back)).toEqual(['active | Green dress | Ana looks at the item | /exchanges/e']);
  const stain = loanIs({ ...back.loan, state: 'reported', case: claim });
  expect(list(stain)).toEqual([
    'needsYou | Please answer the report of Ana | Green dress | /exchanges/e',
  ]);
  const answered = { ...claim, can_answer: false };
  expect(list(loanIs({ ...back.loan, state: 'reported', case: answered }))).toEqual([
    'active | Green dress | Our team looks at the report | /exchanges/e',
  ]);
});

test('an open amount and a new card hold need the borrower, also after the loan', () => {
  const hold = { state: 'held', cents: 3000, until: 'x', asks_new: true } as const;
  expect(list(loanIs({ state: 'reported', picked_up_at: 'x', case: claim, hold }))).toContain(
    'needsYou | Please confirm a new card hold | Green dress | /exchanges/pay?id=e',
  );
  // Both can be open at the same time, and none hides the other one.
  expect(list(loanIs({ state: 'reported', picked_up_at: 'x', case: claim, hold }))).toHaveLength(2);
  const charge = { state: 'open', cents: 1200, at: 'x', refusals: 2 } as const;
  const done = loanIs({ state: 'complete', charge }, { state: 'done', ended_at: 'x' });
  expect(list(done)).toContain('needsYou | Please pay $12.00 | Green dress | /exchanges/pay?id=e');
  expect(list(lent(done)).some((row) => row.startsWith('needsYou'))).toBe(false);
});

test('the last line of a loan', () => {
  const done = loanIs(
    { state: 'complete' },
    { state: 'done', ended_at: at('2027-04-18T18:00:00') },
  );
  expect(endWords(done)).toBe('Returned on April 18');
  expect(endWords(lent(done))).toBe('Lent until April 18');
});

test('the pickup is on the first day, and the return until the return time', () => {
  expect(meetWindow(borrowed, now)).toEqual({
    firstDay: '2027-04-16',
    before: borrowed.meet_before,
  });
  const out = { state: 'borrowed', picked_up_at: 'x' } as const;
  expect(meetWindow(loanIs(out), now)).toEqual({ before: borrowed.loan.return_by });
  // After the return time, and when the lender did not come, they still find a time in the next days.
  const late = new Date('2027-04-18T20:00:00');
  const soon = { before: at('2027-04-21T20:00:00') };
  expect(meetWindow(loanIs({ ...out, is_overdue: true }), late)).toEqual(soon);
  const absent = loanIs({ ...out, lender_was_absent: true });
  expect(meetWindow(absent, now)).toEqual({ before: at('2027-04-19T10:00:00') });
});

test('a loan is new in its first hour', () => {
  const out = (moment: string) => loanIs({ state: 'borrowed', picked_up_at: at(moment) }).loan;
  expect(isNewLoan(out('2027-04-16T12:00:00'), new Date('2027-04-16T12:30:00'))).toBe(true);
  expect(isNewLoan(out('2027-04-16T12:00:00'), new Date('2027-04-16T13:30:00'))).toBe(false);
  expect(isNewLoan(borrowed.loan)).toBe(false);
});
