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
import { accept, afterOneDay, buy, line, moneyArrives, pay, sale, sell } from './sales';
import type { Page } from '@playwright/test';

// The money of a seller after the handoff, with a practice Stripe and a practice bank. Prices are made up.
// tools/stripe/test-withdrawals.mjs does the same with Stripe's real test system.
test.use({ everything: true, own: true });
test.setTimeout(90_000);

/** Maya, on this page, sold a blazer to Sam for $25.00. */
async function soldBlazer(page: Page, backend: Backend) {
  const maya = await becomeMember(page, backend);
  await readyToEarn(backend, maya);
  const { student: sam } = await newMember(backend, 'Sam');
  const sellTo = async (title: string) =>
    sale(maya, sam, await share(maya, { title, photo: 'camel-coat', ...sell }));
  return { maya, sam, sellTo, id: await sellTo('Navy wool blazer') };
}
/** The blazer was sold two days ago, and $25.00 is ready. */
async function readyBlazer(page: Page, backend: Backend) {
  const sold = await soldBlazer(page, backend);
  await afterOneDay(backend);
  await moneyArrives(backend);
  return sold;
}
const withdrawAll = (student: Student) =>
  call<{ id: string }>(student, 'request_withdrawal_v1', {
    p_key: crypto.randomUUID(),
    p_cents: 2500,
    p_cost_cents: 200,
  });

test('a seller follows the money from the handoff to the bank', async ({ page, backend }) => {
  const { id } = await soldBlazer(page, backend);
  await page.goto('/profile');
  await button(page, 'Payments, What you earned and what you paid').click();
  await expect(heading(page, '$0.00')).toBeVisible();
  await expect(button(page, /^Withdraw/)).toBeHidden();
  await expectGoodScreen(page);
  await button(page, 'Not ready yet, About 2 business days after the meetup, $25.00').click();
  await expect(heading(page, '+$25.00')).toBeVisible();
  await expect(page.getByText('Navy wool blazer, sold to Sam')).toBeVisible();
  await expect(page.getByText('Time to report a problem')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'View the exchange').click();
  await expect(page).toHaveURL(new RegExp(`/exchanges/${id}`));
  await button(page, 'View my earnings').click();

  await afterOneDay(backend);
  await page.reload();
  await expect(heading(page, '$0.00')).toBeVisible();
  await moneyArrives(backend);
  await page.reload();
  await expect(heading(page, '$25.00')).toBeVisible();
  await expect(button(page, /^Navy wool blazer, .*Received, \+\$25.00/)).toBeVisible();
  await expectGoodScreen(page);

  await button(page, 'Withdraw').click();
  await expect(heading(page, 'How much would you like to withdraw?')).toBeVisible();
  await expect(page.getByText('Example Bank, ending 6789')).toBeVisible();
  await expect(page.getByText('The cost is $2.00 each time')).toBeVisible();
  await expectGoodScreen(page);
  const amount = page.getByLabel('Amount');
  await expect(amount).toHaveValue('25.00');
  await amount.fill('25.01');
  await expect(page.getByText('You can withdraw up to $25.00')).toBeVisible();
  await amount.fill('2');
  await expect(page.getByText('Please choose more than the cost of $2.00')).toBeVisible();
  await expect(button(page, 'Review')).toBeDisabled();
  await amount.fill('25');
  await button(page, 'Review').click();

  // The cost changes while the page is open. Nobody pays a cost that they did not see.
  await expect(heading(page, 'Withdraw $25.00')).toBeVisible();
  await expect(line(page, 'Withdrawal cost')).toContainText('−$2.00');
  await expectGoodScreen(page);
  await backend.team(`update app.price_rules set fixed_cents = 300 where kind = 'withdrawal'`);
  await button(page, 'Withdraw $23.00').click();
  await expect(page.getByText('The withdrawal cost has changed')).toBeVisible();
  await expect(line(page, 'You receive')).toContainText('$22.00');
  await expectGoodScreen(page);
  await button(page, 'Withdraw $22.00').click();
  await expect(heading(page, '$22.00 is on its way')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Done').click();

  await expect(heading(page, '$0.00')).toBeVisible();
  await button(page, 'View my withdrawal').click();
  await expect(heading(page, 'Your withdrawal is on its way')).toBeVisible();
  await expectGoodScreen(page);
  await backend.work();
  await backend.team(`update app.withdrawals set seen_at = now() - interval '2 days'`);
  await backend.work();
  await page.goto('/notifications');
  await button(page, /Your withdrawal is complete/).click();
  await expect(heading(page, 'Your withdrawal is complete')).toBeVisible();
  await expect(page.getByText('Is the money not in your account?')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Go to my payments').click();
  await expect(button(page, /^Withdrawal to your bank, .*Sent, −\$25.00/)).toBeVisible();
});

test('the bank sends the money back, and the student adds another account', async ({
  page,
  backend,
}) => {
  const { maya } = await readyBlazer(page, backend);
  backend.stripe.bank('returns');
  const { id } = await withdrawAll(maya);
  await backend.work();
  await backend.team(`update app.withdrawals set seen_at = now() - interval '2 days'`);
  await backend.work();
  await page.goto('/notifications');
  await button(page, /Your bank returned a withdrawal/).click();
  await expect(page).toHaveURL(new RegExp(id));
  await expect(heading(page, 'Your bank returned the money')).toBeVisible();
  await expect(page.getByText('$25.00 is back in your earnings')).toBeVisible();
  await expectGoodScreen(page);

  // The page of Stripe opens outside of BARTR.
  await page
    .context()
    .route('https://connect.stripe.com/**', (route) =>
      route.fulfill({ body: 'The page of Stripe' }),
    );
  const opened = page.waitForEvent('popup');
  await button(page, 'Update my bank account').click();
  await (await opened).close();

  await page.goto('/payments');
  await expect(heading(page, '$25.00')).toBeVisible();
  await expect(page.getByText('Your bank returned the last withdrawal')).toBeVisible();
  await expectGoodScreen(page);
  backend.stripe.changeBank('4321');
  await page.goto('/payments/withdraw');
  await expect(page.getByText('Your bank account is new')).toBeVisible();
  await expect(button(page, 'Review')).toBeHidden();
  await expectGoodScreen(page);
  await page.goto('/notifications');
  await expect(button(page, /Your bank account was changed/)).toBeVisible();
  await backend.team(`update app.payout_accounts set bank_since = now() - interval '73 hours'`);
  await page.goto('/payments/withdraw');
  await expect(page.getByText('Example Bank, ending 4321')).toBeVisible();
});

test('a report stops one payment, and the seller can explain their view', async ({
  page,
  backend,
}) => {
  const { sam, sellTo, id } = await soldBlazer(page, backend);
  await sellTo('Black leather belt');
  const report = await call<{ id: string }>(sam, 'problem_v1', {
    p_key: crypto.randomUUID(),
    p_exchange_id: id,
    p_reason: 'damaged',
    p_words: 'There is a hole.',
  });
  await afterOneDay(backend);
  await moneyArrives(backend);
  await page.goto('/payments');
  await expect(heading(page, '$25.00')).toBeVisible();
  await button(page, /^Navy wool blazer, .*Under review/).click();
  await expect(heading(page, '$25.00 is under review')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Explain my view').click();
  await expect(page).toHaveURL(new RegExp(`/cases/${report.id}`));
});

test('a buyer sees the card hold, then the receipt', async ({ page, backend }) => {
  const { student: priya } = await newMember(backend, 'Priya');
  await readyToEarn(backend, priya);
  const coat = await share(priya, { title: 'Camel wool coat', ...sell });
  const maya = await becomeMember(page, backend);
  await page.goto('/payments');
  await expect(heading(page, 'No payments yet')).toBeVisible();
  await expectGoodScreen(page);
  await page.goto('/payments/holds');
  await expect(heading(page, 'You have no card holds')).toBeVisible();

  await buy(maya, coat, 2850);
  await accept(priya);
  await pay(maya, 2850);
  await page.goto('/payments');
  await button(page, 'Card holds, $28.50').click();
  await expect(heading(page, '$28.50 in card holds')).toBeVisible();
  await expect(line(page, 'Camel wool coat')).toContainText('$28.50');
  await expectGoodScreen(page);
  await button(page, 'Go to my exchanges').click();
  await expect(page).toHaveURL(/exchanges$/);
});

test('what stops a withdrawal is said before it begins', async ({ page, backend }) => {
  await readyBlazer(page, backend);
  // Stripe is silent: no amount can be chosen, and nothing is lost.
  backend.stripe.says('nothing');
  await page.goto('/payments/withdraw');
  await expect(heading(page, 'Stripe does not answer at the moment')).toBeVisible();
  await expectGoodScreen(page);
  backend.stripe.says('paused');
  await button(page, 'Try again').click();
  await expect(page.getByText('You cannot withdraw at the moment')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Open my earnings setup').click();
  await expect(heading(page, 'Your earnings setup is paused')).toBeVisible();

  backend.stripe.says('ready');
  await backend.team(`update app.price_rules set fixed_cents = 2500 where kind = 'withdrawal'`);
  await page.goto('/payments/withdraw');
  await expect(page.getByText('Your earnings are still small')).toBeVisible();
  await expectGoodScreen(page);
  // An address with an amount that is not possible leads back to the amount.
  await backend.team(`update app.price_rules set fixed_cents = 200 where kind = 'withdrawal'`);
  await page.goto('/payments/review?cents=999999');
  await expect(heading(page, 'Please choose the amount again')).toBeVisible();
  await button(page, 'Choose the amount').click();
  await expect(heading(page, 'How much would you like to withdraw?')).toBeVisible();
});

test('how it works, tax documents, the setup and the reminder', async ({ page, backend }) => {
  await readyBlazer(page, backend);
  await page.goto('/payments');
  await button(page, 'How earnings work').click();
  await expect(heading(page, 'From a sale to your bank')).toBeVisible();
  await expect(page.getByText(/The cost is \$2.00 each time/)).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'I understand').click();
  await button(page, 'Tax documents').click();
  await expect(heading(page, 'Your tax documents are at Stripe')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Back').click();
  await button(page, 'Earnings setup, Ready to earn').click();
  await expect(page.getByText('Example Bank, ending 6789')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Go to my payments').click();
  await expect(heading(page, '$25.00')).toBeVisible();

  await page.goto('/payments/reminder');
  await expect(heading(page, '$25.00 is waiting for you')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Remind me later').click();
  await expect(heading(page, '$25.00')).toBeVisible();
});

test('earnings stay reachable when selling is switched off again', async ({ page, backend }) => {
  await readyBlazer(page, backend);
  await backend.team('update app.feature_flags set is_on = false');
  await page.goto('/profile');
  await button(page, 'Payments, What you earned and what you paid').click();
  await expect(button(page, 'Withdraw')).toBeVisible();
  await expect(button(page, 'List an item')).toBeHidden();
});
