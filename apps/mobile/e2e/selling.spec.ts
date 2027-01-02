import type { Locator, Page } from '@playwright/test';

import { fillIn, kind, openForm } from './listing-form';
import {
  becomeMember,
  button,
  call,
  expect,
  expectGoodScreen,
  heading,
  newMember,
  readyToEarn,
  share,
  test,
  type Student,
} from './practice';

// Stripe's payment sheet exists only on a phone. Chrome leaves it out: our server asks the practice Stripe,
// and the test says what the card of the buyer answers. The prices are the made-up ones of seed.sql.
test.use({ everything: true, own: true });
test.setTimeout(90_000);

type Deal = {
  id: string;
  state: string;
  payment: { state: string };
  end: { kind: string } | null;
};
const dealOf = async (student: Student) =>
  (await call<{ exchanges: Deal[] }>(student, 'my_exchanges_v1', {})).exchanges[0]!;
const offerOf = async (student: Student) =>
  (await call<{ offers: { id: string }[] }>(student, 'my_exchanges_v1', {})).offers[0]!.id;
const buy = (student: Student, item: string, total: number, message = '') =>
  call<{ id: string }>(student, 'offer_to_buy_v1', {
    p_key: crypto.randomUUID(),
    p_item_id: item,
    p_total_cents: total,
    p_message: message,
  });
const accept = async (student: Student) =>
  call(student, 'answer_offer_v1', { p_offer_id: await offerOf(student), p_accept: true });
async function ask<Answer>(student: Student, name: string, body: object) {
  const { data, error } = await student.functions.invoke<Answer>(name, { body });
  expect(error, name).toBeNull();
  return data!;
}
async function pay(student: Student, total_cents: number) {
  const { id: exchange_id } = await dealOf(student);
  await ask(student, 'payment', { exchange_id, total_cents });
  return ask<{ state: string }>(student, 'payment-check', { exchange_id });
}
/** One student suggests a place and a time in two minutes, and the other one agrees. */
async function plan(one: Student, two: Student) {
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
const line = (within: Page | Locator, words: string) =>
  within.getByText(words, { exact: true }).last().locator('xpath=../..');
const sell = { swap: null, sell: { cents: 2500 } };

async function openItem(page: Page, title: string) {
  await page.goto('/home');
  await button(page, new RegExp(`^${title}`)).click();
}

test('a seller sets a price, accepts, and hands the item over', async ({ page, backend }) => {
  const maya = await becomeMember(page, backend);
  await openForm(page);
  await fillIn(page, 'Navy wool blazer');
  await button(page, 'Continue').click();
  await expect(button(page, 'Sell')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Sell').click();
  await expect(heading(page, 'Set your price')).toBeVisible();
  await page.getByLabel('Your price').fill('25,000');
  await expect(page.getByText('Please write an amount, such as 25 or 25.50')).toBeVisible();
  await page.getByLabel('Your price').fill('101');
  await expect(page.getByText('The highest price for you is $100.00 at the moment')).toBeVisible();
  await expect(button(page, 'View preview')).toBeDisabled();
  await page.getByLabel('Your price').fill('25');
  await expect(line(page, 'Buyer pays')).toContainText('$28.50');
  await expectGoodScreen(page);

  // Without the setup at Stripe, the page says what is needed, and nothing is lost.
  await button(page, 'View preview').click();
  await expect(heading(page, '$28.50')).toBeVisible();
  await expect(button(page, 'Publish')).toBeHidden();
  await expectGoodScreen(page);
  backend.stripe.says('ready');
  await button(page, 'Set up your earnings').click();
  await button(page, 'Begin').click();
  await button(page, 'Continue').last().click();
  await button(page, 'Close the form').click();
  await expect(heading(page, 'You are ready to earn')).toBeVisible();
  await button(page, 'Continue my listing').click();
  await kind(page, 'I confirm that this item belongs to me and is genuine').click();
  await button(page, 'Publish').click();
  await expect(heading(page, 'Your listing is published')).toBeVisible();
  await expectGoodScreen(page);
  const [{ id: blazer }] = (await call<{ id: string }[]>(maya, 'my_items_v1', {})) as [
    { id: string },
  ];

  // A price can change. Every list shows the new total at once.
  await page.goto(`/my-items/${blazer}`);
  await button(page, 'Change the price').click();
  await page.getByLabel('Your price').fill('20');
  await button(page, 'Save changes').click();
  await expect(page.getByText('Buyer pays $23.00')).toBeVisible();
  await button(page, 'Change the price').click();
  await page.getByLabel('Your price').fill('25.00');
  await button(page, 'Save changes').click();
  await expect(page.getByText('Buyer pays $28.50')).toBeVisible();
  await expect(page.getByText('You receive $25.00')).toBeVisible();
  await expectGoodScreen(page);

  const { student: sam } = await newMember(backend, 'Sam');
  await buy(sam, blazer, 2850, 'I need it for an interview.');
  await page.goto('/notifications');
  await button(page, /Sam would like to buy/).click();
  await expect(page.getByText('I need it for an interview.')).toBeVisible();
  await expect(line(page, 'Sam pays')).toContainText('$28.50');
  await expect(line(page, 'You receive')).toContainText('$25.00');
  await expectGoodScreen(page);
  await button(page, 'Accept').click();
  await expect(heading(page, 'You accepted the offer from Sam')).toBeVisible();
  await expect(page.getByText(/Please keep the item/)).toBeVisible();
  await expectGoodScreen(page);

  // The bank holds the amount, so now the meetup can be planned.
  await pay(sam, 2850);
  await page.reload();
  await expect(button(page, 'Plan the meetup')).toBeVisible();
  await expect(page.getByText('The bank of Sam holds $28.50')).toBeVisible();
  await expectGoodScreen(page);
  const id = await plan(sam, maya);
  await call(sam, 'arrive_v1', { p_exchange_id: id });
  await page.reload();
  await button(page, 'I am here').click();
  await button(page, 'Show my code').click();
  await expect(page.getByText(/After the scan, you receive \$25.00/)).toBeVisible();
  await expectGoodScreen(page);
  const numbers = await page.getByText(/^Or enter/).innerText();
  await call(sam, 'check_v1', { p_exchange_id: id });
  const answer = await ask(sam, 'handoff', {
    exchange_id: id,
    code: numbers.replace(/\D/g, ''),
  });
  expect(answer).toEqual({ result: 'done' });
  await expect(heading(page, 'Your item has been sold')).toBeVisible();
  await expect(page.getByText(/You receive \$25.00/).last()).toBeVisible();
  await expectGoodScreen(page);
  await page.goto('/my-items');
  await page.getByRole('radio', { name: 'Finished' }).click();
  await expect(button(page, /^Navy wool blazer.*Sold on/)).toBeVisible();
});

test('a buyer sees the full price, pays by card hold, checks the item and receives it', async ({
  page,
  backend,
}) => {
  const { student: priya } = await newMember(backend, 'Priya');
  await readyToEarn(backend, priya);
  const coat = await share(priya, { title: 'Camel wool coat', size: 'S', ...sell });
  const maya = await becomeMember(page, backend);

  await page.getByRole('radio', { name: 'Buy' }).click();
  await expect(button(page, /^Camel wool coat, \$28.50/)).toBeVisible();
  await expectGoodScreen(page);
  await openItem(page, 'Camel wool coat');
  await expect(button(page, 'Buy for $28.50')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Total price. View the details').click();
  const details = page.getByRole('dialog', { name: 'What the price includes' });
  await expect(line(details, 'Priya receives')).toContainText('$25.00');
  await expect(line(details, 'Service fee')).toContainText('$3.50');
  await expectGoodScreen(page);
  await button(page, 'Close').last().click();

  await button(page, 'Buy for $28.50').click();
  await expect(page.getByText('You pay only if Priya accepts')).toBeVisible();
  await expectGoodScreen(page);
  // The price goes up while the page is open. Nobody pays an amount that they did not see.
  await backend.team('update app.items set price_cents = 3000 where id = $1', [coat]);
  await button(page, 'Send my offer for $28.50').click();
  await expect(page.getByText('The price has changed')).toBeVisible();
  await expectGoodScreen(page);
  await page.getByLabel('Message to Priya (optional)').fill('I can meet any afternoon.');
  await button(page, 'Send my offer for $34.00').click();
  await expect(heading(page, 'Your offer is with Priya')).toBeVisible();
  await expect(page.getByText('Your offer: $34.00')).toBeVisible();
  await expectGoodScreen(page);

  await accept(priya);
  await page.goto('/notifications');
  await button(page, /^(New: )?Priya accepted/).click();
  await expect(heading(page, 'Priya accepted')).toBeVisible();
  await expect(button(page, 'Plan the meetup')).toBeHidden();
  await expectGoodScreen(page);
  await button(page, 'Confirm the payment').click();
  await expect(heading(page, 'Confirm the payment').last()).toBeVisible();
  await expectGoodScreen(page);

  // The card is refused, then Stripe does not answer, then another card works.
  backend.stripe.card('refused');
  await button(page, 'Pay $34.00').click();
  await expect(page.getByText('Your payment is not confirmed yet')).toBeVisible();
  await expectGoodScreen(page);
  backend.stripe.card('away');
  await button(page, 'Pay $34.00').click();
  await expect(page.getByText('Stripe does not answer at the moment')).toBeVisible();
  backend.stripe.card('good');
  await button(page, 'Pay $34.00').click();
  await expect(page.getByText('Your bank holds $34.00')).toBeVisible();
  await expectGoodScreen(page);

  const id = await plan(priya, maya);
  await call(priya, 'arrive_v1', { p_exchange_id: id });
  await page.reload();
  await button(page, 'I am here').click();
  await button(page, 'Check the item').click();
  await expect(page.getByText(/Your card is charged only after the scan/)).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Accept and complete').click();
  await button(page, 'Enter the code by hand').click();
  const { code } = await call<{ code: string }>(priya, 'show_code_v1', { p_exchange_id: id });
  await page.getByRole('textbox').fill(code === '123456' ? '654321' : '123456');
  await button(page, 'Confirm the code').click();
  await expect(page.getByText('This code is not right')).toBeVisible();

  // Stripe is silent in the worst moment. Both keep what they have until we know.
  backend.stripe.card('away');
  await page.getByRole('textbox').fill(code);
  await button(page, 'Confirm the code').click();
  await expect(heading(page, 'The payment is being completed')).toBeVisible();
  await expect(
    page.getByRole('alert').getByText(/Please do not exchange the item yet/),
  ).toBeVisible();
  await expectGoodScreen(page);
  backend.stripe.card('good');
  await backend.work();
  await expect(heading(page, 'The item is yours')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Receipt').click();
  await expect(line(page, 'Total')).toContainText('$34.00');
  await expect(page.getByText('Payment completed')).toBeVisible();
  await expectGoodScreen(page);
  await page.goto('/exchanges');
  await expect(button(page, /^Camel wool coat, Bought on/)).toBeVisible();
});

test('a sale can stop at every step, and nobody is charged', async ({ page, backend }) => {
  const maya = await becomeMember(page, backend);
  const { student: priya } = await newMember(backend, 'Priya');
  await readyToEarn(backend, priya);
  const coat = await share(priya, { title: 'Camel wool coat', ...sell });
  const openDeal = async () => {
    await page.goto(`/exchanges/${(await dealOf(maya)).id}`);
  };
  const charged = () =>
    backend.rows(`select count(*)::int as count from app.ledger_entries where kind = 'charge'`);

  // The seller says no.
  const { id: first } = await buy(maya, coat, 2850);
  await page.goto(`/offers/${first}`);
  await call(priya, 'answer_offer_v1', { p_offer_id: first, p_accept: false });
  await page.reload();
  await expect(heading(page, 'Priya declined the offer')).toBeVisible();
  await expect(page.getByText(/You were not charged/)).toBeVisible();
  await expectGoodScreen(page);

  // The buyer changes their mind after the bank holds the amount.
  await buy(maya, coat, 2850);
  await accept(priya);
  await pay(maya, 2850);
  await openDeal();
  await button(page, 'Cancel this exchange').click();
  await page.getByRole('radio', { name: 'I changed my mind' }).click();
  await expect(page.getByText('You are not charged')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Cancel this exchange').click();
  await expect(heading(page, 'The exchange was cancelled')).toBeVisible();
  await expect(page.getByText(/You were not charged/)).toBeVisible();
  await expectGoodScreen(page);
  await backend.work();
  expect((await dealOf(maya)).payment.state).toBe('released');

  // The hold ends before the meetup, so the buyer confirms it again.
  await buy(maya, coat, 2850);
  await accept(priya);
  await pay(maya, 2850);
  backend.stripe.endHolds();
  await ask(maya, 'payment-check', { exchange_id: (await dealOf(maya)).id });
  await openDeal();
  await expect(page.getByText('The hold of your bank has ended')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Confirm the payment').click();
  await button(page, 'Pay $28.50').click();
  await expect(button(page, 'Plan the meetup')).toBeVisible();

  // Stripe pauses the seller.
  backend.stripe.says('paused');
  await ask(priya, 'earnings-check', {});
  await openDeal();
  await expect(page.getByText(/Priya cannot receive payments at the moment/)).toBeVisible();
  await expectGoodScreen(page);
  await readyToEarn(backend, priya);

  // Nobody pays in time.
  await buy(maya, coat, 2850);
  await accept(priya);
  await backend.team(
    `update app.payments set pay_until = now() - interval '1 minute' where state = 'waiting'`,
  );
  await backend.work();
  await openDeal();
  await expect(page.getByText(/The payment was not confirmed in time/)).toBeVisible();
  await expectGoodScreen(page);
  expect(await charged()).toEqual([{ count: 0 }]);

  // Our team closes all payments. The item stays visible, and the button explains it.
  await backend.team(`update app.feature_flags set is_on = false where name = 'paid_deals'`);
  await page.goto(`/offers/buy?item=${coat}`);
  await button(page, 'Send my offer for $28.50').click();
  await expect(page.getByText('Payments are not open at the moment')).toBeVisible();
  await expectGoodScreen(page);
});
