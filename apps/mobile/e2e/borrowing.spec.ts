import type { Page } from '@playwright/test';

import { fillIn, kind, openForm } from './listing-form';
import {
  agreed,
  damage,
  decide,
  loanOf,
  pass,
  payLoan,
  photograph,
  photographed,
  pickedUp,
  pickupDay,
  request,
  returned,
  scan,
  shareDress,
} from './loans';
import {
  becomeMember,
  button,
  call,
  expect,
  expectGoodScreen,
  heading,
  newMember,
  readyToEarn,
  sheetButton,
  test,
  type Backend,
} from './practice';
import { accept, dealOf, line, plan } from './sales';

// Two students and one dress, from the first look to the last decision. A person of our team decides in the
// database, and the practice Stripe answers for the cards. The prices are the made-up ones of seed.sql.
test.use({ everything: true, own: true });
test.setTimeout(120_000);

const dress = 'Black slip dress';
async function good(page: Page, title: string | RegExp) {
  await expect(heading(page, title).last()).toBeVisible();
  await expectGoodScreen(page);
}
async function takePhoto(page: Page) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    button(page, `Take a photo of “${dress}”`).click(),
  ]);
  await chooser.setFiles('assets/photos/black-dress.jpg');
}
async function enterCode(page: Page, code: string) {
  await button(page, 'Enter the code by hand').click();
  await page.getByRole('textbox').fill(code);
  await button(page, 'Confirm the code').click();
}
const times = async (count: number, step: () => Promise<void>) => {
  for (let done = 0; done < count; done += 1) await step();
};
const codeOf = async (student: Parameters<typeof call>[0], exchange: string) =>
  (await call<{ code: string }>(student, 'show_code_v1', { p_exchange_id: exchange })).code;

/** Ana lends, and the student on this page borrows. */
async function asBorrower(page: Page, backend: Backend) {
  const { student: ana } = await newMember(backend, 'Ana');
  const item = await shareDress(backend, ana);
  const maya = await becomeMember(page, backend);
  const open = (id: string) => page.goto(`/exchanges/${id}`);
  return { ana, maya, item, pair: { lender: ana, borrower: maya, item }, open };
}
/** The student on this page lends, and Leila borrows. */
async function asLender(page: Page, backend: Backend) {
  const maya = await becomeMember(page, backend);
  const item = await shareDress(backend, maya);
  const { student: leila } = await newMember(backend, 'Leila');
  const open = (id: string) => page.goto(`/exchanges/${id}`);
  return { maya, leila, item, pair: { lender: maya, borrower: leila, item }, open };
}

test('a borrower asks, picks up, returns, and the card hold ends', async ({ page, backend }) => {
  const { ana, maya, item } = await asBorrower(page, backend);
  await page.goto('/home');
  await page.getByRole('radio', { name: 'Borrow' }).click();
  await expect(button(page, new RegExp(`^${dress}, \\$7.00`))).toBeVisible();
  await expectGoodScreen(page);
  await button(page, new RegExp(`^${dress}`)).click();
  await expect(button(page, 'Choose dates')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Choose dates').click();
  const days = page.getByRole('button', { name: /day, \w+ \d+$/, disabled: false });
  await expect(days.first()).toBeVisible();
  await expect(button(page, 'Ask to borrow')).toBeDisabled();
  await expectGoodScreen(page);
  await days.first().click();
  await expectGoodScreen(page);
  await days.first().click();
  await button(page, 'Ask to borrow').click();
  await good(page, 'Please review your request');
  await button(page, 'Read the borrowing rules').click();
  await good(page, 'The rules are the same for everyone');
  await button(page, 'I understand').click();
  await button(page, 'Continue').click();
  await expect(page.getByText(/Please agree to the rules/)).toBeVisible();
  await kind(page, 'I agree to the borrowing rules').click();
  await page.getByLabel('Message to Ana (optional)').fill('For a dinner with my family.');
  await button(page, 'Continue').click();
  await expect(page.getByRole('dialog', { name: 'Send this request?' })).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Send my request').click();
  await good(page, 'Your request is with Ana');

  // Only one loan at a time for a new student.
  await accept(ana);
  await page.goto(`/offers/borrow?item=${item}`);
  await expect(button(page, 'View my borrowed item')).toBeVisible();
  await expectGoodScreen(page);

  const { id } = await dealOf(maya);
  await page.goto('/notifications');
  await button(page, /^(New: )?Ana said yes/).click();
  await good(page, 'Ana accepted your request');
  await button(page, 'Plan the pickup').click();
  await expect(heading(page, 'Where would you like to meet?')).toBeVisible();
  await page.goto(`/exchanges/day?id=${id}`);
  await expect(page.getByText(/The pickup is on the first day of the loan/)).toBeVisible();
  await expectGoodScreen(page);
  await pickupDay(backend, id);
  await plan(maya, ana);
  await call(ana, 'arrive_v1', { p_exchange_id: id });
  await page.goto(`/exchanges/${id}`);
  await button(page, 'I am here').click();
  await expect(button(page, 'Take photos together')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Take photos together').click();
  await expect(button(page, 'Confirm the photos')).toBeDisabled();
  await good(page, 'Take photos together');
  await takePhoto(page);
  await expect(page.getByRole('img', { name: /Condition today, photo 1/ })).toBeVisible();
  await call(ana, 'confirm_photos_v1', { p_exchange_id: id });
  await expect(page.getByText('Ana confirmed the photos')).toBeVisible();
  await kind(page, 'We both looked at the item').click();
  await button(page, 'Confirm the photos').click();
  await good(page, 'Both of you confirmed');
  await button(page, 'Continue to the card hold').click();

  await good(page, 'Confirm before you take the item');
  await expect(line(page, 'You pay')).toContainText('$7.00');
  await expect(line(page, 'Card hold')).toContainText('$30.00');
  await button(page, 'Pay $7.00 and place the hold').click();
  await expect(page.getByText('Please agree before you continue.')).toBeVisible();
  await page.getByRole('checkbox', { name: /^If a person decides on an amount/ }).click();
  backend.stripe.card('refused');
  await button(page, 'Pay $7.00 and place the hold').click();
  await good(page, 'Your card hold is not confirmed yet');
  backend.stripe.card('good');
  await button(page, 'Use another card').click();
  await expect(heading(page, 'Scan the code')).toBeVisible();
  await expectGoodScreen(page);
  await enterCode(page, await codeOf(ana, id));
  await good(page, 'The loan has started');
  await expect(page.getByText('The loan has started', { exact: true })).toHaveCount(1);

  await pass(backend, id, '1 day', 1);
  await page.goto('/exchanges');
  await expect(button(page, new RegExp(`^${dress}, Return it by`))).toBeVisible();
  await expectGoodScreen(page);
  await button(page, new RegExp(`^${dress}`)).click();
  await expect(heading(page, /left$/)).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Return it early').click();
  await good(page, 'Would you like to return it early?');
  await button(page, 'Suggest an early return').click();
  await expect(heading(page, 'Where would you like to meet?')).toBeVisible();

  await plan(maya, ana);
  await page.goto(`/exchanges/${id}`);
  await button(page, 'I am here').click();
  await expect(button(page, 'Take a photo of the item now')).toBeVisible();
  await expectGoodScreen(page);
  await call(ana, 'arrive_v1', { p_exchange_id: id });
  await button(page, 'Take photos together').click();
  await good(page, 'Please photograph the item as it is now');
  await expect(button(page, 'Show my code to Ana')).toBeDisabled();
  await takePhoto(page);
  await button(page, 'Show my code to Ana').click();
  await expect(page.getByText(/After the scan, the item is back with Ana/)).toBeVisible();
  await expectGoodScreen(page);
  expect(await scan(maya, ana, id)).toEqual({ result: 'returned' });
  await good(page, 'The item has been returned');
  await call(ana, 'finish_return_v1', { p_exchange_id: id, p_accept: false });
  await page.reload();
  await good(page, 'Ana chose “Inspect later”');
  await call(ana, 'finish_return_v1', { p_exchange_id: id, p_accept: true });
  await page.reload();
  await good(page, 'Your loan is complete');
  await button(page, 'Loan record').click();
  await good(page, 'Loan record');
  await expect(page.getByText('It has ended and was not charged')).toBeVisible();
  await page.goto('/exchanges');
  await expect(button(page, new RegExp(`^${dress}, Returned on`))).toBeVisible();
});

test('a lender lists, suggests other days, hands over and looks at the return', async ({
  page,
  backend,
}) => {
  const maya = await becomeMember(page, backend);
  await readyToEarn(backend, maya);
  await openForm(page);
  await fillIn(page, dress);
  await button(page, 'Continue').click();
  await button(page, 'Lend').click();
  await good(page, 'Set the rules for your loan');
  await page.getByLabel('Value of the item').fill('30');
  await page.getByLabel('Rental price').fill('4');
  await expect(line(page, 'The borrower pays')).toContainText('$7.00');
  await expectGoodScreen(page);
  await button(page, /^Days when it is available/).click();
  await good(page, 'Block the days when you need it');
  await button(page, 'Next month').click();
  await page.getByRole('checkbox', { disabled: false }).nth(20).click();
  await button(page, 'Save').click();
  await button(page, 'What you should know before you lend').click();
  await good(page, 'What you should know before you lend');
  await button(page, 'I understand').click();
  await button(page, 'View preview').click();
  await kind(page, 'I confirm that this item belongs to me and is genuine').click();
  await expectGoodScreen(page);
  await button(page, 'Publish').click();
  await good(page, 'Your listing is published');
  const [{ id: item }] = (await call<{ id: string }[]>(maya, 'my_items_v1', {})) as [
    { id: string },
  ];
  await page.goto(`/my-items/${item}`);
  await expect(heading(page, dress).last()).toBeVisible();
  await expectGoodScreen(page);

  const { student: leila } = await newMember(backend, 'Leila');
  const { id: offer } = await request(leila, item, 'For a dinner with my family.');
  await page.goto('/notifications');
  await button(page, /Leila would like to borrow/).click();
  await expect(page.getByText('For a dinner with my family.')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Suggest other days').click();
  await expect(heading(page, 'Which days suit you better?')).toBeVisible();
  await button(page, 'Next month').click();
  await page
    .getByRole('button', { name: /day, \w+ \d+$/, disabled: false })
    .first()
    .click();
  await expect(page.getByText(/Leila decides about it/)).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Send these days').click();
  await expect(page.getByText(/^You suggested/)).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Accept this request').click();
  await good(page, 'You accepted the request of Leila');

  const { id } = await dealOf(maya);
  expect(offer).not.toBe(id);
  await pickupDay(backend, id);
  await plan(leila, maya);
  await call(leila, 'arrive_v1', { p_exchange_id: id });
  await page.reload();
  await button(page, 'I am here').click();
  await photograph(leila, id, item);
  await button(page, 'Take photos together').click();
  await kind(page, 'We both looked at the item').click();
  await button(page, 'Confirm the photos').click();
  await expect(button(page, 'Waiting for Leila')).toBeVisible();
  await expectGoodScreen(page);
  await call(leila, 'confirm_photos_v1', { p_exchange_id: id });
  await button(page, 'Show my code to Leila').click();
  await good(page, 'Leila confirms the card hold');
  await call(leila, 'check_v1', { p_exchange_id: id });
  await payLoan(leila, id);
  await expect(page.getByText(/After the scan, the loan begins/)).toBeVisible();
  await expectGoodScreen(page);
  const numbers = (await page.getByText(/^Or enter/).innerText()).replace(/\D/g, '');
  const body = { exchange_id: id, code: numbers };
  expect((await leila.functions.invoke('handoff', { body })).data).toEqual({ result: 'done' });
  await good(page, /^Return in/);

  await plan(leila, maya);
  await call(leila, 'arrive_v1', { p_exchange_id: id });
  await photograph(leila, id, item);
  await page.reload();
  await button(page, 'I am here').click();
  await button(page, 'Take photos together').click();
  await button(page, 'Scan the code').click();
  await enterCode(page, await codeOf(leila, id));
  await good(page, 'Is the item in the same condition?');
  await button(page, 'Inspect later').click();
  await good(page, 'You have 48 hours to inspect the item');
  await button(page, 'Accept and complete').click();
  await expect(page.getByRole('dialog', { name: 'Is everything in order?' })).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Go back').click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await button(page, 'Accept and complete').click();
  await sheetButton(page, 'Accept and complete').click();
  await good(page, 'Your item has been returned');
  // The page stands once in the history, so Back never shows it again.
  await expect(page.getByText(/Your \$4.00 is added to your earnings/)).toHaveCount(1);
  await page.goto('/payments');
  await expect(page.getByText(new RegExp(dress)).first()).toBeVisible();
  await expectGoodScreen(page);
  await button(page, new RegExp(`^Loan: ${dress}`)).click();
  await expect(page.getByText(`${dress}, lent to Leila`)).toBeVisible();
  await expect(page.getByText('You both confirmed the pickup')).toBeVisible();
  await expectGoodScreen(page);
});

test('a lender reports damage, and our team decides', async ({ page, backend }) => {
  const { leila, pair, open } = await asLender(page, backend);
  const id = await returned(backend, pair);
  await open(id);
  await button(page, 'Report damage').click();
  await good(page, 'What kind of damage is it?');
  await page.getByRole('radio', { name: /^Stain or smell/ }).click();
  await page.getByLabel('Please explain').fill('A small stain at the left sleeve.');
  await page.getByLabel('Fair cost of the repair (optional)').fill('31');
  await expect(page.getByText('Please enter $30.00 or less.')).toBeVisible();
  await expect(button(page, 'Send to Leila')).toBeDisabled();
  await page.getByLabel('Fair cost of the repair (optional)').fill('12');
  await button(page, 'Send to Leila').click();
  await good(page, 'Leila has 24 hours to answer');
  await button(page, 'View the report').click();
  await expect(page.getByText('A small stain at the left sleeve.')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'View the loan').click();
  await expect(heading(page, 'Leila has 24 hours to answer')).toBeVisible();

  const [{ id: report }] = (await call<{ id: string }[]>(leila, 'my_cases_v1', {})) as [
    { id: string },
  ];
  const no = { p_case_id: report, p_words: 'It was there before.', p_agrees: false };
  await call(leila, 'answer_case_v1', no);
  await page.reload();
  await good(page, 'A person in our team decides now');
  await decide(backend, id, 1200);
  await page.reload();
  await good(page, 'Our decision: $12.00');
  await expect(line(page, 'For the damage or loss')).toContainText('$12.00');
  await button(page, 'Ask for one more review').click();
  await page.getByLabel('What should we look at again?').fill('The cleaning costs more.');
  await expectGoodScreen(page);
  await button(page, 'Send to our team').click();
  await expect(page.getByText('One more review is open')).toBeVisible();
  await expectGoodScreen(page);
});

test('a borrower answers a report, agrees, and sees the decision', async ({ page, backend }) => {
  const { ana, maya, pair } = await asBorrower(page, backend);
  const first = await returned(backend, pair);
  await damage(ana, first, 1200);
  await page.goto('/exchanges');
  await button(page, /^Please answer the report of Ana/).click();
  await good(page, 'Ana reported damage');
  await expect(line(page, 'Repair or cleaning')).toContainText('$12.00');
  await expect(line(page, 'Not charged')).toContainText('$18.00');
  await button(page, 'I do not agree').click();
  await good(page, 'Please tell us your view');
  await page.goBack();
  await button(page, 'I agree').click();
  await good(page, 'You agreed on $12.00');
  await backend.work();
  expect((await loanOf(maya, first)).hold?.state).toBe('charged');
});

test('a borrower is late, the item is missing, and it still comes back', async ({
  page,
  backend,
}) => {
  const { ana, pair, open, maya, item } = await asBorrower(page, backend);
  const id = await pickedUp(backend, pair);
  await open(id);
  await button(page, 'Report damage or loss').click();
  await good(page, 'Thank you for telling us early');
  await page.getByRole('radio', { name: 'The item is damaged' }).click();
  await page.getByLabel('Please explain').fill('A button fell off.');
  await expectGoodScreen(page);
  await button(page, 'Send to Ana').click();
  await expect(button(page, 'Start the return')).toBeVisible();

  await pass(backend, id, '3 days', 3);
  await page.reload();
  await good(page, /overdue$/);
  await pass(backend, id, '1 day', 1);
  await page.reload();
  await expect(page.getByText('We opened a missing item case.')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'It is lost or damaged').click();
  await expect(page.getByLabel('Your answer')).toHaveValue('The item is lost or damaged. ');
  await expectGoodScreen(page);
  await page.goBack();
  await expect(button(page, 'I can return it now')).toBeVisible();

  await plan(maya, ana);
  await photograph(maya, id, item);
  expect(await scan(maya, ana, id)).toEqual({ result: 'returned' });
  await page.reload();
  await good(page, 'The item has been returned');
});

test('a lender waits for a late item, and the card of the borrower refuses', async ({
  page,
  backend,
}) => {
  const { pair, open } = await asLender(page, backend);
  const id = await pickedUp(backend, pair);
  await pass(backend, id, '3 days', 3);
  await open(id);
  await good(page, /overdue$/);
  await expect(button(page, 'Send a friendly reminder')).toBeVisible();
  await pass(backend, id, '26 hours', 1);
  await page.reload();
  await good(page, 'We opened a missing item case');
  await pass(backend, id, '25 hours', 1);

  backend.stripe.endHolds();
  backend.stripe.card('refused');
  await decide(backend, id, 3000);
  await page.reload();
  await good(page, 'Our decision: $30.00');
  await times(3, () => pass(backend, id, '4 days', 4));
  await page.reload();
  await good(page, 'We could not collect the $30.00');
});

test('a borrower confirms a new hold, objects to a later charge, and pays an open amount', async ({
  page,
  backend,
}) => {
  const { ana, maya, pair, open } = await asBorrower(page, backend);
  const id = await returned(backend, pair);
  await damage(ana, id, null);
  await open(id);
  await expect(page.getByText('Ana did not name a price')).toBeVisible();
  // The hold of the bank ends soon, and the question is still open.
  await backend.team(
    `update app.payments set capture_before = now() + interval '30 hours' where exchange_id = $1 and kind = 'hold'`,
    [id],
  );
  await backend.work();
  await page.reload();
  await button(page, 'Please confirm a new card hold').click();
  await good(page, /^Your card hold ends/);
  await button(page, 'Confirm the new hold').click();
  await expect(heading(page, 'Ana reported damage')).toBeVisible();
  await expect(button(page, 'Please confirm a new card hold')).toBeHidden();

  await pass(backend, id, '25 hours', 1);
  backend.stripe.endHolds();
  await backend.team(
    `update app.payments set state = 'ended' where exchange_id = $1 and kind = 'hold'`,
    [id],
  );
  await decide(backend, id, 1200);
  await page.reload();
  await good(page, 'We plan to charge $12.00');
  await button(page, 'I do not agree').click();
  await expect(page.getByLabel('What should we look at again?')).toBeVisible();
  await button(page, 'Close').last().click();

  backend.stripe.card('refused');
  await times(3, () => pass(backend, id, '3 days', 3));
  expect((await loanOf(maya, id)).charge?.state).toBe('open');
  await page.goto('/exchanges');
  await button(page, /^Please pay \$12.00/).click();
  await good(page, 'Your card refused $12.00');
  await page.goto(`/exchanges/${id}`);
  await good(page, 'Your card refused $12.00');
  backend.stripe.card('good');
  await button(page, 'Pay with another card').click();
  // Two pages have this button. So first wait for the second page.
  await expect(heading(page, 'Open amount')).toBeVisible();
  await button(page, 'Pay with another card').last().click();
  await good(page, 'Our decision: $12.00');
});

test('a borrower waits in vain at the return, and is not late', async ({ page, backend }) => {
  const { ana, maya, item, pair, open } = await asBorrower(page, backend);
  const id = await pickedUp(backend, pair);
  await plan(maya, ana);
  await call(maya, 'arrive_v1', { p_exchange_id: id });
  await photograph(maya, id, item);
  await backend.team(
    `update app.plans set starts_at = now() - interval '1 hour' where exchange_id = $1`,
    [id],
  );
  await backend.team(
    `update app.exchange_people set arrived_at = now() - interval '1 hour' where exchange_id = $1 and student_id is not null and arrived_at is not null`,
    [id],
  );
  await open(id);
  await button(page, 'I do not feel comfortable').click();
  await expect(button(page, 'Leave and tell our team')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'I feel safe').click();
  await button(page, 'The other student did not arrive').click();
  await good(page, 'You did everything right');
  await pass(backend, id, '4 days', 4);
  await page.reload();
  await good(page, 'You did everything right');
  await expect(button(page, 'Suggest a new time')).toBeVisible();
});

test('both can cancel before the pickup, and nobody pays', async ({ page, backend }) => {
  const { maya, ana, pair, open } = await asBorrower(page, backend);
  const id = await photographed(backend, pair);
  await payLoan(maya, id);
  await open(id);
  await button(page, 'Cancel this loan').click();
  await page.getByRole('radio', { name: 'I found another item' }).click();
  await good(page, 'Would you like to cancel the loan?');
  await button(page, 'Cancel the loan').click();
  await good(page, 'The loan was cancelled');
  await backend.work();
  expect((await loanOf(maya, id)).hold?.state).toBe('released');

  // The next time, the lender cancels. The borrower did nothing wrong.
  const next = await agreed(backend, pair);
  await call(ana, 'cancel_exchange_v1', {
    p_exchange_id: next,
    p_reason: 'keep',
    p_message: 'I am sorry.',
  });
  await open(next);
  await good(page, 'Ana had to cancel');
});

test('with borrowing switched off, nothing new begins, and a running loan still comes back', async ({
  page,
  backend,
}) => {
  const { ana, maya, item, pair, open } = await asBorrower(page, backend);
  const id = await pickedUp(backend, pair);
  await backend.team(`update app.feature_flags set is_on = false where name = 'borrowing'`);
  await page.goto('/home');
  await expect(page.getByRole('radio', { name: 'All' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Borrow' })).toBeHidden();
  await page.goto('/help');
  await expect(page.getByText('How does a swap work?')).toBeVisible();
  await expect(page.getByText('How does borrowing work?')).toBeHidden();
  await page.goto(`/offers/borrow?item=${item}`);
  await good(page, 'Borrowing opens later');
  await expect(page.getByText('You can already buy, swap and ask for free items.')).toBeVisible();
  await backend.team(`update app.feature_flags set is_on = false where name = 'paid_deals'`);
  await page.reload();
  await expect(page.getByText('You can already swap and ask for free items.')).toBeVisible();
  await backend.team(`update app.feature_flags set is_on = true where name = 'paid_deals'`);
  await page.goto('/home');
  await openForm(page);
  await fillIn(page, 'Denim jacket');
  await button(page, 'Continue').click();
  await expect(button(page, 'Swap')).toBeVisible();
  await expect(button(page, 'Lend')).toBeHidden();

  await open(id);
  await good(page, 'The loan has started');
  await photograph(maya, id, item);
  expect(await scan(maya, ana, id)).toEqual({ result: 'returned' });
  await call(ana, 'finish_return_v1', { p_exchange_id: id, p_accept: true });
  await page.reload();
  await good(page, 'Your loan is complete');
});
