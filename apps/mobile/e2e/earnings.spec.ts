import { becomeMember, button, expect, expectGoodScreen, heading, test } from './practice';

// Stripe's own form only exists on a real phone: docs/engineering/express-device-test.md. Chrome shows a
// practice window in its place. Everything around it is real: our server function, the database, the app.
test.describe('earnings setup', () => {
  test.use({ everything: true, own: true });

  test('a student sets up earnings once, and only Stripe says "ready"', async ({
    page,
    backend,
  }) => {
    await becomeMember(page, backend);
    await page.goto('/profile');
    await button(page, 'Earnings setup, Needed before you sell or lend').click();
    await expect(heading(page, 'Set up your earnings')).toBeVisible();
    await expectGoodScreen(page);

    await button(page, 'I study here from another country').click();
    await expect(heading(page, 'International students are welcome')).toBeVisible();
    await expectGoodScreen(page);
    await button(page, 'Back').click();

    await button(page, 'Begin').click();
    await expect(heading(page, 'Is this your legal name?')).toBeVisible();
    await expectGoodScreen(page);
    await page.getByLabel('Legal first name').fill('Maia');
    await button(page, 'Continue').click();

    // Closing the form is not an answer.
    await button(page, 'Close the form').click();
    await expect(heading(page, 'Your earnings setup is not finished')).toBeVisible();
    await expectGoodScreen(page);

    backend.stripe.says('checking');
    await button(page, 'Continue the setup').click();
    await button(page, 'Close the form').click();
    await expect(heading(page, 'Stripe is checking your details')).toBeVisible();
    await expectGoodScreen(page);
    await button(page, 'How long the check takes').click();
    await expect(heading(page, 'How long the check takes').last()).toBeVisible();
    await expectGoodScreen(page);
    await button(page, 'I understand').click();
    await button(page, 'Go to Home').click();
    await expect(button(page, 'Add your first item')).toBeVisible();

    await backend.team(`update app.payout_accounts set checking_at = now() - interval '3 days'`);
    await page.goto('/earnings');
    await expect(heading(page, 'A person at Stripe is reviewing')).toBeVisible();
    await expectGoodScreen(page);

    backend.stripe.says('ready');
    await page.goto('/earnings');
    await expect(heading(page, 'Ready to earn')).toBeVisible();
    await expect(page.getByText('Maia Example')).toBeVisible();
    await expectGoodScreen(page);
    await page.goto('/notifications');
    await expect(page.getByText('You are ready to earn')).toBeVisible();
    expect(backend.stripe.accounts()).toBe(1);
  });

  test('something new is open, paused, or refused: each has its own way forward', async ({
    page,
    backend,
  }) => {
    await becomeMember(page, backend);
    backend.stripe.says('ready');
    await page.goto('/earnings/form');
    await button(page, 'Close the form').click();
    await expect(heading(page, 'You are ready to earn')).toBeVisible();
    await expectGoodScreen(page);

    backend.stripe.says('asks', ['identity.individual.date_of_birth.day', 'external_account']);
    await page.goto('/earnings');
    await expect(heading(page, 'Action needed: two more details')).toBeVisible();
    await expect(page.getByText('Your date of birth')).toBeVisible();
    await expect(page.getByText('Your bank account')).toBeVisible();
    await expectGoodScreen(page);

    backend.stripe.says('paused');
    await page.goto('/earnings');
    await expect(heading(page, 'Your earnings setup is paused')).toBeVisible();
    await expectGoodScreen(page);

    backend.stripe.says('refused');
    await page.goto('/earnings');
    await expect(heading(page, 'Earning is not available for you yet')).toBeVisible();
    await expectGoodScreen(page);
    await button(page, 'Contact our team').click();
    await expect(page).toHaveURL(/help\/contact/);
  });

  test('when Stripe does not answer, nothing is lost and nobody is "ready"', async ({
    page,
    backend,
  }) => {
    await becomeMember(page, backend);
    backend.stripe.says('nothing');
    await page.goto('/earnings/form');
    await expect(heading(page, 'The form could not load')).toBeVisible();
    await expectGoodScreen(page);
    backend.stripe.says('ready');
    await button(page, 'Try again').click();
    await expect(button(page, 'Close the form')).toBeVisible();
  });
});

test('while selling is switched off, the setup does not exist', async ({ page, backend }) => {
  await becomeMember(page, backend);
  await page.goto('/profile');
  await expect(heading(page, 'My account')).toBeVisible();
  await expect(page.getByText('Earnings setup')).toBeHidden();
  await page.goto('/earnings');
  await expect(heading(page, 'Selling is not open yet')).toBeVisible();
  await page.goto('/payments');
  await expect(heading(page, 'Selling is not open yet')).toBeVisible();
});
