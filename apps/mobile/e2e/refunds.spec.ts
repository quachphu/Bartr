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
  type Backend,
  type Student,
} from './practice';
import { afterOneDay, line, moneyArrives, sale, sell } from './sales';
import type { Page } from '@playwright/test';

// Money that goes back, for both students. Our team decides in the database, as the runbook says.
// tools/stripe/test-refunds.mjs does the same with Stripe's real test system.
test.use({ everything: true, own: true });
test.setTimeout(90_000);

const refund = (backend: Backend, exchange: string, item: number, fee: number) =>
  backend.team(
    `select app.refund((select number from app.exchanges where id = $1), $2, $3, 'The lining was torn.')`,
    [exchange, item, fee],
  );
/** One day later the worker asks Stripe again. */
const nextDay = async ({ team, work }: Backend) => {
  await team(`update app.refunds set seen_at = now() - interval '2 days'`);
  await work();
};
/** Maya, on this page, sold a blazer to Sam for $25.00, and has the money. */
async function seller(page: Page, backend: Backend) {
  const maya = await becomeMember(page, backend);
  await readyToEarn(backend, maya);
  const { student: sam } = await newMember(backend, 'Sam');
  const sellMore = async (title: string) => {
    const id = await sale(maya, sam, await share(maya, { title, photo: 'camel-coat', ...sell }));
    await afterOneDay(backend);
    await moneyArrives(backend);
    return id;
  };
  return { maya, sellMore, id: await sellMore('Navy wool blazer') };
}
const withdrawAll = async (student: Student, { work }: Backend) => {
  await call(student, 'request_withdrawal_v1', {
    p_key: crypto.randomUUID(),
    p_cents: 2500,
    p_cost_cents: 200,
  });
  await work();
};

test('a buyer follows a refund, also when the bank sends it back', async ({ page, backend }) => {
  const { student: priya } = await newMember(backend, 'Priya');
  await readyToEarn(backend, priya);
  const coat = await share(priya, { title: 'Camel wool coat', ...sell });
  const maya = await becomeMember(page, backend);
  const id = await sale(priya, maya, coat);
  await refund(backend, id, 2500, 350);

  await page.goto('/notifications');
  await button(page, /Your refund has started/).click();
  await expect(heading(page, 'Your refund of $28.50 has started')).toBeVisible();
  await expect(page.getByText('We start the refund')).toBeVisible();
  await expect(page.getByText('The lining was torn.')).toBeVisible();
  await expectGoodScreen(page);
  await backend.work();
  await page.reload();
  await expect(page.getByText('We started the refund')).toBeVisible();
  await expect(page.getByText('“Started” does not mean “received”')).toBeVisible();

  await button(page, 'It did not arrive').click();
  await expect(heading(page, 'How can we help?')).toBeVisible();
  await expect(page.getByLabel('Your message')).toHaveValue(/^Exchange D-\d+: $/);
  await expectGoodScreen(page);
  await button(page, 'Back').click();
  await button(page, 'Go to my payments').click();
  await expect(button(page, /^Refund: Camel wool coat, .*Started, \+\$28.50/)).toBeVisible();
  await expectGoodScreen(page);

  backend.stripe.bank('returns');
  await nextDay(backend);
  await page.goto('/notifications');
  await button(page, /Your bank sent the refund back/).click();
  await expect(page.getByText('Your $28.50 stays yours')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Contact our team').click();
  await page.getByLabel('Your message').fill('My old card is closed. What can we do?');
  await button(page, 'Send').click();
  await expect(page).toHaveURL(/\/cases\//);

  await backend.team('select app.refund_settled(id) from app.refunds');
  await page.goto('/payments');
  await button(page, /^Refund: Camel wool coat, .*Complete/).click();
  await expect(heading(page, 'Your refund of $28.50 is complete')).toBeVisible();
  await expectGoodScreen(page);
});

test('a seller who withdrew sees what is open, and the next sale pays it', async ({
  page,
  backend,
}) => {
  const { maya, sellMore, id } = await seller(page, backend);
  await withdrawAll(maya, backend);
  await refund(backend, id, 2500, 350);
  await page.goto('/payments');
  await expect(page.getByText('$25.00 is still open')).toBeVisible();
  await expect(button(page, 'Withdraw')).toBeHidden();
  await expectGoodScreen(page);
  await button(page, 'Read why').click();
  await expect(page.getByText('$25.00 goes back to Sam')).toBeVisible();
  await expect(line(page, 'Taken from your earnings')).toContainText('−$0.00');
  await expect(line(page, 'Still open')).toContainText('$25.00');
  await expect(page.getByText('Your next earnings pay it first', { exact: true })).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'I do not agree').click();
  await expect(page.getByLabel('Your message')).toHaveValue(/^Exchange D-\d+: $/);

  await sellMore('Black leather belt');
  await page.goto('/payments');
  await expect(heading(page, '$0.00')).toBeVisible();
  await expect(page.getByText('is still open')).toBeHidden();
  await button(page, /^Back to the buyer: Navy wool blazer, .*Taken back, −\$25.00/).click();
  await expect(page.getByText('Nothing is open')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'I understand').click();
  await expect(heading(page, '$0.00')).toBeVisible();
});

test('a refund before the seller was paid takes nothing from other earnings', async ({
  page,
  backend,
}) => {
  const { maya } = await seller(page, backend);
  const { student: priya } = await newMember(backend, 'Priya');
  const id = await sale(maya, priya, await share(maya, { title: 'Black leather belt', ...sell }));
  await refund(backend, id, 2500, 350);
  await page.goto('/payments');
  await expect(heading(page, '$25.00')).toBeVisible();
  await expect(button(page, /^Not ready yet/)).toBeHidden();
  await button(page, /^Black leather belt, .*Returned/).click();
  await expect(heading(page, '$25.00')).toBeVisible();
  await expect(page.getByText('The amount went back to the buyer')).toBeVisible();
  await expectGoodScreen(page);
});

test('a bank checks one payment: the others stay free, and both endings are clear', async ({
  page,
  backend,
}) => {
  const { sellMore } = await seller(page, backend);
  await sellMore('Black leather belt');
  await backend.stripe.dispute('needs_response');
  await backend.work();
  await page.goto('/notifications');
  await button(page, /A bank is checking one payment/).click();
  await expect(page.getByText('Sam asked the bank for the money back')).toBeVisible();
  await expect(page.getByText('We answer with the exchange record')).toBeVisible();
  await expect(page.getByText('$25.00 waits')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Explain my view').click();
  await expect(page.getByLabel('Your message')).toHaveValue(/^Exchange D-\d+: $/);
  await button(page, 'Back').click();
  await expect(page.getByText('$25.00 waits')).toBeVisible();

  await backend.stripe.dispute('under_review');
  await backend.work();
  await page.reload();
  await expect(page.getByText('We answered with the exchange record')).toBeVisible();
  await button(page, 'Go to my payments').click();
  await expect(heading(page, '$25.00')).toBeVisible();
  await expect(button(page, 'Withdraw')).toBeVisible();
  await expect(button(page, 'Not ready yet, Bank review, $25.00')).toBeVisible();
  await expect(button(page, /^Black leather belt, .*Bank review/)).toBeVisible();
  await expectGoodScreen(page);

  await backend.stripe.dispute('won');
  await backend.work();
  await page.goto('/notifications');
  await button(page, /The bank has decided for you/).click();
  await expect(heading(page, '+$25.00')).toBeVisible();
  await page.goto('/payments');
  await expect(heading(page, '$50.00')).toBeVisible();
});

test('the bank decides for the buyer: the seller reads what was taken', async ({
  page,
  backend,
}) => {
  await seller(page, backend);
  await backend.stripe.dispute('needs_response');
  await backend.work();
  await backend.stripe.dispute('lost');
  await backend.work();
  await page.goto('/notifications');
  await button(page, /A payment goes back to the buyer/).click();
  await expect(page.getByText('The bank decided for the buyer.')).toBeVisible();
  await expect(line(page, 'Still open')).toContainText('$0.00');
  await expect(page.getByText('Do you have a question?')).toBeVisible();
  await expectGoodScreen(page);
});
