// What two students do with a borrowed item, without the screens. borrowing.spec.ts walks through the screens.
import { call, expect, readyToEarn, share, type Backend, type Student } from './practice';
import { photoFile } from './photo-file.mjs';
import { accept, ask, dealOf } from './sales';

/** $4.00 for the lender and a made-up fee of $3.00. The dress is worth $30.00. */
export const lend = { swap: null, lend: { cents: 400, value_cents: 3000, hours: 72 } };
export const total = 700;

type Loan = {
  state: string;
  hold: { state: string } | null;
  decision: { cents: number } | null;
  charge: { state: string } | null;
};
export const loanOf = async (student: Student, exchange: string) =>
  (await call<{ loan: Loan }>(student, 'exchange_v1', { p_exchange_id: exchange })).loan;

export async function shareDress(backend: Backend, lender: Student) {
  await readyToEarn(backend, lender);
  return share(lender, { title: 'Black slip dress', photo: 'black-dress', type: 'Dress', ...lend });
}
/** From tomorrow on, for three days. */
export async function request(student: Student, item: string, message = '') {
  const choices = await call<{ first_day: string }>(student, 'borrow_choices_v1', {});
  const last = new Date(`${choices.first_day}T12:00:00Z`);
  last.setUTCDate(last.getUTCDate() + 2);
  return call<{ id: string }>(student, 'request_loan_v1', {
    p_key: crypto.randomUUID(),
    p_item_id: item,
    p_first_day: choices.first_day,
    p_last_day: last.toISOString().slice(0, 10),
    p_total_cents: total,
    p_message: message,
  });
}
/** Moves one loan into the past, such as '1 day'. The clock of the computer never moves. */
export async function pass({ team, work }: Backend, exchange: string, much: string, days = 0) {
  const back = (...names: string[]) =>
    names.map((name) => `${name} = ${name} - $2::interval`).join(', ');
  const values = [exchange, much];
  await team(
    `update app.loans set first_day = first_day - ${String(days)}, last_day = last_day - ${String(days)},
     ${back('pickup_from', 'return_by', 'due_at', 'picked_up_at', 'returned_at', 'inspect_until', 'overdue_at', 'absent_at')}
     where exchange_id = $1`,
    values,
  );
  await team(`update app.exchanges set ${back('meet_before')} where id = $1`, values);
  await team(
    `update app.payments set ${back('capture_before', 'pay_until')} where exchange_id = $1`,
    values,
  );
  await team(`update app.cases set ${back('created_at')} where exchange_id = $1`, values);
  await team(
    `update app.loan_decisions set ${back('decided_at', 'review_until')} where exchange_id = $1`,
    values,
  );
  await work();
}
/** The first day of the loan is today. */
export const pickupDay = (backend: Backend, exchange: string) =>
  pass(backend, exchange, '1 day', 1);

export async function photograph(student: Student, exchange: string, item: string) {
  const body = await photoFile('black-dress');
  const sent = await student.functions.invoke(`exchange-photos?exchange=${exchange}&item=${item}`, {
    body,
  });
  expect(sent.error).toBeNull();
}
/** The card hold, and then the price with the same card. */
export async function payLoan(borrower: Student, exchange: string) {
  const body = { exchange_id: exchange, total_cents: total, agreed: true };
  await ask(borrower, 'payment', body);
  await ask(borrower, 'payment-check', { exchange_id: exchange });
  const price = await ask<{ state: string }>(borrower, 'payment', body);
  expect(price.state).toBe('held');
}
/** One student shows the code, and the other one scans it. */
export async function scan(shows: Student, scans: Student, exchange: string) {
  const { code } = await call<{ code: string }>(shows, 'show_code_v1', { p_exchange_id: exchange });
  return ask<{ result: string }>(scans, 'handoff', { exchange_id: exchange, code });
}

type Pair = { lender: Student; borrower: Student; item: string };
/** Both agreed, and the first day is today. */
export async function agreed(backend: Backend, { lender, borrower, item }: Pair) {
  await request(borrower, item);
  await accept(lender);
  const { id } = await dealOf(borrower);
  await pickupDay(backend, id);
  return id;
}
export async function photographed(backend: Backend, pair: Pair) {
  const id = await agreed(backend, pair);
  const here = { p_exchange_id: id };
  await photograph(pair.borrower, id, pair.item);
  await call(pair.lender, 'confirm_photos_v1', here);
  await call(pair.borrower, 'confirm_photos_v1', here);
  await call(pair.borrower, 'check_v1', here);
  return id;
}
/** The dress is with the borrower. */
export async function pickedUp(backend: Backend, pair: Pair) {
  const id = await photographed(backend, pair);
  await payLoan(pair.borrower, id);
  expect(await scan(pair.lender, pair.borrower, id)).toEqual({ result: 'done' });
  return id;
}
/** The dress is back, and the lender looks at it. */
export async function returned(backend: Backend, pair: Pair) {
  const id = await pickedUp(backend, pair);
  await photograph(pair.borrower, id, pair.item);
  expect(await scan(pair.borrower, pair.lender, id)).toEqual({ result: 'returned' });
  return id;
}
export const damage = (lender: Student, exchange: string, cents: number | null) =>
  call(lender, 'report_damage_v1', {
    p_key: crypto.randomUUID(),
    p_exchange_id: exchange,
    p_kind: 'stain',
    p_cents: cents,
    p_words: 'A small stain at the left sleeve.',
  });
/** A person of our team decides in the database. */
export async function decide({ team, work }: Backend, exchange: string, cents: number) {
  await team(
    `select app.decide_loan((select number from app.exchanges where id = $1), $2, 'The stain is new. Cleaning is enough.')`,
    [exchange, cents],
  );
  await work();
}
