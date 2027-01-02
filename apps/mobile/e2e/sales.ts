// What two students do with an item for sale, without the screens. selling.spec.ts walks through the screens.
import type { Locator, Page } from '@playwright/test';

import { call, expect, type Backend, type Student } from './practice';

export type Deal = {
  id: string;
  state: string;
  payment: { state: string };
  end: { kind: string } | null;
};
export const dealOf = async (student: Student) =>
  (await call<{ exchanges: Deal[] }>(student, 'my_exchanges_v1', {})).exchanges[0]!;
export const offerOf = async (student: Student) =>
  (await call<{ offers: { id: string }[] }>(student, 'my_exchanges_v1', {})).offers[0]!.id;
export const buy = (student: Student, item: string, total: number, message = '') =>
  call<{ id: string }>(student, 'offer_to_buy_v1', {
    p_key: crypto.randomUUID(),
    p_item_id: item,
    p_total_cents: total,
    p_message: message,
  });
export const accept = async (student: Student) =>
  call(student, 'answer_offer_v1', { p_offer_id: await offerOf(student), p_accept: true });
export async function ask<Answer>(student: Student, name: string, body: object) {
  const { data, error } = await student.functions.invoke<Answer>(name, { body });
  expect(error, name).toBeNull();
  return data!;
}
export async function pay(student: Student, total_cents: number) {
  const { id: exchange_id } = await dealOf(student);
  await ask(student, 'payment', { exchange_id, total_cents });
  return ask<{ state: string }>(student, 'payment-check', { exchange_id });
}
/** One student suggests a place and a time in two minutes, and the other one agrees. */
export async function plan(one: Student, two: Student) {
  const { id } = await dealOf(one);
  const { places } = await call<{ places: { id: string }[] }>(one, 'plan_choices_v1', {
    p_exchange_id: id,
  });
  const { idea } = await call<{ idea: { id: string } }>(one, 'suggest_plan_v1', {
    p_exchange_id: id,
    p_place_id: places[0]!.id,
    p_starts_at: new Date(Date.now() + 120_000).toISOString(),
    p_sign: '',
    p_note: '',
  });
  await call(two, 'agree_plan_v1', { p_plan_id: idea.id });
  return id;
}
/** One line of a price: the words, and the amount beside them. */
export const line = (within: Page | Locator, words: string) =>
  within.getByText(words, { exact: true }).last().locator('xpath=../..');
export const sell = { swap: null, sell: { cents: 2500 } };

/** A whole sale at the price of `sell`: $25.00 for the seller, $28.50 from the buyer. */
export async function sale(seller: Student, buyer: Student, item: string) {
  await buy(buyer, item, 2850);
  await accept(seller);
  await pay(buyer, 2850);
  const id = await plan(buyer, seller);
  const here = { p_exchange_id: id };
  await call(seller, 'arrive_v1', here);
  await call(buyer, 'arrive_v1', here);
  await call(buyer, 'check_v1', here);
  const { code } = await call<{ code: string }>(seller, 'show_code_v1', here);
  const answer = await ask<{ result: string }>(buyer, 'handoff', { exchange_id: id, code });
  expect(answer).toEqual({ result: 'done' });
  return id;
}

/** The time for a report is over, and our worker sends the part of the seller. */
export async function afterOneDay({ team, work }: Backend) {
  await team(
    `update app.exchanges set ended_at = now() - interval '25 hours' where ended_at is not null`,
  );
  await work();
}
/** Two business days later, the card money has arrived. */
export const moneyArrives = ({ team }: Backend) =>
  team('update app.transfers set ready_at = now()');
