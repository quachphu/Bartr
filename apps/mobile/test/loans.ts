import type { Case, Exchange, Loan, Offer } from '@/lib/backend';

/** One loan for the tests: Ana lends a dress from April 16 to 18, and Leila borrows it. */
export const at = (text: string) => new Date(text).toISOString();
const person = {
  ...{ sign: '', arrived_at: null, late_minutes: null, missed: false },
  ...{ checked_at: null, photos_ok: false, photos_ok_at: null },
};
const dress = {
  ...{ id: 'dress', title: 'Green dress', size: 'S', size_is_estimate: false },
  ...{ condition: 'Good', photo: 'p' },
};
const loan: Loan = {
  ...{ state: 'planned', is_overdue: false, first_day: '2027-04-16', last_day: '2027-04-18' },
  return_by: at('2027-04-18T18:00:00'),
  ...{ value_cents: 3000, rental_cents: 400, fee_cents: 300, total_cents: 700 },
  ...{ picked_up_at: null, returned_at: null, inspect_until: null, inspects: false },
  ...{ lender_was_absent: false, hold: null, case: null, decision: null, charge: null },
};
/** What the borrower sees. */
export const borrowed: Exchange & { loan: Loan } = {
  ...{ id: 'e', number: 1001, kind: 'loan', state: 'open', is_owner: false, loan },
  other: { preferred_name: 'Ana', username: 'ana.wears', exchanges: 2, rating: null },
  ...{ item_id: 'dress', review: { mine: null, can_write: false }, gives: [], receives: [dress] },
  ...{ created_at: at('2027-04-09T10:00:00'), meet_before: at('2027-04-16T23:59:00') },
  ...{ ended_at: null, plan: null, idea: null, changes_left: 2, may_leave_at: null },
  ...{ police_phone: null, campus: 'CSULB', me: person, them: person, payment: null, end: null },
};
export type LoanDeal = typeof borrowed;
export const loanIs = (changes: Partial<Loan>, more: Partial<Exchange> = {}): LoanDeal => ({
  ...borrowed,
  ...more,
  loan: { ...loan, ...changes },
});
/** The same loan, as the lender sees it. */
export const lent = (deal: LoanDeal): LoanDeal => ({
  ...deal,
  is_owner: true,
  other: { ...deal.other, preferred_name: 'Leila' },
  gives: deal.receives,
  receives: [],
});
export const plan = {
  ...{ id: 'x', starts_at: at('2027-04-16T12:00:00'), note: '', is_mine: false },
  place: { id: 'l', name: 'Library entrance', note: '' },
};
export const claim: Case = {
  ...{ id: 'c', number: 'P-1001', kind: 'loan', reason: 'stain', words: 'At the sleeve.' },
  ...{ is_mine: false, state: 'open', created_at: at('2027-04-18T20:00:00'), exchange_id: 'e' },
  ...{ item: dress, other: borrowed.other, asks_other: true, asked_cents: 1200 },
  answer_by: at('2027-04-19T20:00:00'),
  ...{ can_answer: true, answer: null, agrees: null, answered_at: null, closed_at: null },
  ...{ took_action: null, outcome: null },
};
export const request: Offer = {
  ...{ id: 'o', kind: 'loan', state: 'waiting', is_mine: false, item: dress, gives: [] },
  other: lent(borrowed).other,
  price: { item_cents: 400, fee_cents: 300, total_cents: 700 },
  loan: {
    ...{ first_day: '2027-04-16', last_day: '2027-04-18', value_cents: 3000 },
    ...{ idea: null, borrowed: 4, late: 0 },
  },
  ...{ message: '', meet_days: [], created_at: at('2027-04-09T10:00:00') },
  ...{ answer_by: at('2027-04-11T10:00:00'), exchange_id: null },
};
