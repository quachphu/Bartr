import type { Page } from '@playwright/test';

import {
  becomeMember,
  button,
  expect,
  expectGoodScreen,
  heading,
  newEmail,
  sheetButton,
  test,
} from './practice';

async function agreeToAll(page: Page) {
  for (const document of ['Terms of Service', 'Community Guidelines', 'Privacy Policy']) {
    await page.getByRole('checkbox', { name: document }).click();
  }
}

async function takeTour(page: Page) {
  await page.goto('/');
  await expect(heading(page, 'Exchange clothing with students on your campus')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Begin the tour').click();
  for (const next of [
    'Show me how to add an item',
    'Confirm the size',
    'Continue to swapping',
    'Suggest this swap',
    'Continue to giving away',
    'Choose Noor',
    'Continue to meeting safely',
    'Continue to a practice question',
  ]) {
    await expect(button(page, next)).toBeVisible();
    await expectGoodScreen(page);
    await button(page, next).click();
  }
  await page.getByRole('radio', { name: 'Do not scan, and select “Get help”' }).click();
  await expectGoodScreen(page);
  await button(page, 'Finish the tour').click();
  await expect(heading(page, 'You are ready to begin')).toBeVisible();
  await expectGoodScreen(page);
}

async function join(page: Page, codes: Map<string, string>, email: string) {
  await page.getByRole('radio', { name: 'I am 18 or older' }).click();
  await expectGoodScreen(page);
  await button(page, 'Continue').click();
  await page.getByLabel('School email').fill(email);
  await expectGoodScreen(page);
  await button(page, 'Send code').click();
  await expect(heading(page, 'Please enter your code')).toBeVisible();
  await expectGoodScreen(page);
  await page.getByLabel('6-digit code').fill(codes.get(email)!);
  await button(page, 'Continue').click();

  await page.getByLabel('Legal first name').fill('Maya');
  await page.getByLabel('Legal last name').fill('Example');
  await expectGoodScreen(page);
  await button(page, 'Continue').click();
  await page.getByRole('radio').first().click();
  await expect(page.getByText('This username is available.')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Continue').click();

  await button(page, 'Terms of Service').click();
  await expect(heading(page, 'Terms of Service').first()).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Back').last().click();
  await agreeToAll(page);
  await expectGoodScreen(page);
  await button(page, 'Create my account').click();
  await expect(heading(page, 'Our community promises')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'I agree to these promises').click();
  await expect(heading(page, 'Welcome, Maya')).toBeVisible();
}

test('a new student joins, saves preferences and logs out', async ({ page, backend }) => {
  test.setTimeout(90_000);
  await page.goto('/join/age');
  await join(page, backend.codes, newEmail());

  await expectGoodScreen(page);
  await button(page, 'Begin').click();
  await page.getByRole('checkbox', { name: 'Women’s clothing' }).click();
  await expectGoodScreen(page);
  await button(page, 'Continue to sizes').click();
  await button(page, 'Tops, Not added').click();
  await page.getByRole('checkbox', { name: 'S', exact: true }).click();
  await page.getByRole('checkbox', { name: 'M', exact: true }).click();
  await expectGoodScreen(page);
  await button(page, 'Save').click();
  await expect(button(page, 'Tops, S, M')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Continue').last().click();

  await page.getByRole('checkbox', { name: 'Vintage' }).click();
  await expectGoodScreen(page);
  await button(page, 'Continue').last().click();
  await expect(heading(page, 'What would you like to do first?')).toBeVisible();
  await expect(page.getByText('Borrow for an event')).toBeHidden();
  await expectGoodScreen(page);
  await button(page, 'Skip this step').last().click();

  await page.getByRole('switch', { name: /Library entrance/ }).click();
  await expectGoodScreen(page);
  await button(page, 'Continue').last().click();
  await page.getByRole('checkbox', { name: 'Monday midday' }).click();
  await expectGoodScreen(page);
  await button(page, 'Continue').last().click();
  await expect(heading(page, 'You decide what others see')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Continue').last().click();

  await expect(button(page, 'Sizes, S, M')).toBeVisible();
  await expect(button(page, 'Style, 1 style')).toBeVisible();
  await expect(button(page, 'Meetup places, 1 place')).toBeVisible();
  await expect(button(page, 'Availability, 1 day')).toBeVisible();
  await expectGoodScreen(page);

  // One answer can be changed, and Save returns to this list.
  await button(page, 'Availability, 1 day').click();
  await page.getByRole('checkbox', { name: 'Friday morning' }).click();
  await button(page, 'Save').click();
  await expect(button(page, 'Availability, 2 days')).toBeVisible();

  await button(page, 'Everything is correct').click();
  await expect(heading(page, 'You are all set, Maya')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'View my profile').click();
  await expect(heading(page, 'Maya')).toBeVisible();
  await expectGoodScreen(page);

  // A phone that was closed opens on Home again, without a second tour.
  await page.goto('/');
  await expect(page.getByRole('tab', { name: 'Home' })).toBeVisible();
  await expect(page.getByText('BARTR is new at your campus')).toBeVisible();
  await expectGoodScreen(page);

  await page.getByRole('tab', { name: 'Profile' }).click();
  await button(page, /^Settings/).click();
  await button(page, 'Log out').click();
  await expect(page.getByRole('dialog', { name: 'Would you like to log out?' })).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Stay logged in').click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await button(page, 'Log out').click();
  await sheetButton(page, 'Log out').click();
  await expect(button(page, 'Begin the tour')).toBeVisible();
});

test('an unfinished account continues at the promises, and a finished one logs in', async ({
  page,
  backend,
}) => {
  const email = newEmail();
  const logIn = async () => {
    await page.goto('/login');
    await page.getByLabel('School email').fill(email);
    await expectGoodScreen(page);
    await button(page, 'Send code').click();
    await expect(heading(page, 'Please enter your code')).toBeVisible();
    await page.getByLabel('6-digit code').fill(backend.codes.get(email)!);
    await expectGoodScreen(page);
    await button(page, 'Log in').click();
  };

  await logIn();
  await expect(page.getByText(`There is no account with ${email} yet.`)).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Create an account with this email').click();
  await page.getByRole('radio', { name: 'I am 18 or older' }).click();
  await button(page, 'Continue').click();
  // The email is already confirmed, so no second code is needed.
  await page.getByLabel('Legal first name').fill('Noor');
  await page.getByLabel('Legal last name').fill('Example');
  await button(page, 'Continue').last().click();
  await page.getByRole('radio', { name: /^@/ }).first().click();
  await button(page, 'Continue').last().click();
  await agreeToAll(page);
  await button(page, 'Create my account').click();
  await expect(heading(page, 'Our community promises')).toBeVisible();

  await page.goto('/');
  await expect(heading(page, 'Our community promises')).toBeVisible();
  await button(page, 'Look around first').click();
  await expect(button(page, 'Finish my account')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Finish my account').click();
  await button(page, 'I agree to these promises').click();
  await button(page, 'Continue later').click();
  await expect(button(page, 'Set your preferences')).toBeVisible();
  await expectGoodScreen(page);

  await page.evaluate(() => localStorage.clear());
  await logIn();
  await expect(button(page, 'Set your preferences')).toBeVisible();
});

test('a guest looks around, and every door leads somewhere', async ({
  page,
  backend: _backend,
}) => {
  await takeTour(page);
  await button(page, 'Look around as a guest').click();
  await expect(page.getByText('BARTR is new at your campus')).toBeVisible();
  await expectGoodScreen(page);
  await page.getByRole('tab', { name: 'Profile' }).click();
  await expect(heading(page, 'Your profile starts here')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'I already have an account').click();
  await expect(heading(page, 'Welcome back')).toBeVisible();
  await button(page, 'Back').click();
  await button(page, 'Create an account').last().click();
  await page.getByRole('radio', { name: 'I am under 18' }).click();
  await button(page, 'Continue').click();
  await expect(heading(page, 'Thank you for your honesty')).toBeVisible();
  await expectGoodScreen(page);
  await button(page, 'Return to the start').click();
  await expect(button(page, 'Begin the tour')).toBeVisible();
});

test('without internet the app explains it and continues after', async ({ page, backend }) => {
  await page.goto('/login');
  await page.getByLabel('School email').fill(newEmail());
  await page.route('**/auth/v1/otp**', (route) => route.abort());
  await button(page, 'Send code').click();
  await expect(page.getByRole('alert')).toContainText('You are offline');
  await expectGoodScreen(page);
  await page.unroute('**/auth/v1/otp**');
  await button(page, 'Send code').click();
  await expect(heading(page, 'Please enter your code')).toBeVisible();
  expect(backend.codes.size).toBeGreaterThan(0);
});

test('an address that does not exist has a way back', async ({ page, backend: _backend }) => {
  for (const address of [
    '/nothing',
    '/tour/nothing',
    '/preferences/size/nothing',
    '/policies/nothing',
  ]) {
    await page.goto(address);
    await expect(heading(page, /does not exist/)).toBeVisible();
    await expectGoodScreen(page);
  }
});

test.describe('with payments and borrowing switched on', () => {
  test.use({ everything: true });

  test('the whole tour is there, with prices from the database', async ({
    page,
    backend: _backend,
  }) => {
    await page.goto('/');
    await expect(page.getByText(/Buy, sell, swap, borrow or give away/)).toBeVisible();
    await button(page, 'Begin the tour').click();
    await expect(heading(page, 'Five ways to exchange clothing')).toBeVisible();
    for (const next of ['Show me how to sell', 'Confirm the size']) {
      await expectGoodScreen(page);
      await button(page, next).click();
    }
    await expect(page.getByText('$28.50 in total')).toBeVisible();
    for (const next of [
      'Next: how you earn',
      'Continue to buying',
      'Show what is included',
      'Continue to swapping',
      'Suggest this swap',
      'Continue to borrowing',
    ]) {
      await expectGoodScreen(page);
      await button(page, next).click();
    }
    await page.getByRole('radio', { name: '72 hours' }).click();
    await expect(page.getByText('For 72 hours, from Ana')).toBeVisible();
    await expectGoodScreen(page);
  });
});

test.describe('the start of the app', () => {
  test.use({ own: true });

  test('an app that is too old asks for the update, also behind a link', async ({
    page,
    backend,
  }) => {
    await backend.team("update app.app_versions set oldest = '9.0.0'");
    await page.goto('/help');
    await expect(heading(page, 'Please update BARTR')).toBeVisible();
    await expect(button(page, 'Update BARTR')).toBeVisible();
    await expect(button(page, 'Back')).toBeHidden();
    await expectGoodScreen(page);

    await backend.team("update app.app_versions set oldest = '0.0.0'");
    await page.reload();
    await expect(heading(page, 'Please update BARTR')).toBeHidden();
  });

  test('a changed document is shown once, with what is different', async ({ page, backend }) => {
    await becomeMember(page, backend);
    await backend.team("update app.policy_versions set published_at = now() - interval '1 day'");
    await backend.team(
      `insert into app.policy_versions (document, version, valid_from, changes) values
       ('terms', '2', '2027-05-15', '[{"title": "Loans", "text": "Loans last up to 72 hours"}]')`,
    );
    await page.goto('/');
    await expect(heading(page, 'We updated our Terms')).toBeVisible();
    await expect(page.getByText(/valid from May 15/)).toBeVisible();
    await expect(page.getByText('Loans last up to 72 hours')).toBeVisible();
    await expectGoodScreen(page);
    await button(page, 'Read the full Terms').click();
    await expect(heading(page, 'Terms of Service').first()).toBeVisible();
    await button(page, 'Back').last().click();
    // Saying no leads to the choice to leave, and back.
    await button(page, 'I do not agree').click();
    await expect(heading(page, 'Delete Account').first()).toBeVisible();
    await button(page, 'Back').last().click();

    // A newer text in this moment: the student reads again before the "yes" counts.
    await backend.team(
      `insert into app.policy_versions (document, version, changes) values
       ('terms', '3', '[{"title": "Privacy", "text": "A clearer list of the data we keep"}]')`,
    );
    await button(page, 'I agree').click();
    await expect(page.getByText('Our documents changed')).toBeVisible();
    await expect(page.getByText('A clearer list of the data we keep')).toBeVisible();
    await button(page, 'I agree').click();
    await expect(page).toHaveURL(/\/home$/);
    await page.goto('/');
    await expect(page).toHaveURL(/\/home$/);
  });
});
