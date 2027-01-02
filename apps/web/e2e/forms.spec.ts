import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { codeFor, newAccount, newEmail, rows } from './practice';

/** Also large text, the accessibility rules and, on request, a picture to look at. */
async function expectGoodPage(page: Page, name: string) {
  // After a form, Next.js shows the page a moment before it sets the title.
  await expect(page).toHaveTitle(/BARTR/);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, help }) => `${id}: ${help}`)).toEqual([]);
  const wider = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(wider).toBe(0);
  const folder = process.env.PICTURES;
  if (folder) {
    await page.screenshot({
      path: `${folder}/${test.info().project.name}-${name}.png`,
      fullPage: true,
    });
  }
}
const heading = (page: Page, name: string) => page.getByRole('heading', { level: 1, name });
const button = (page: Page, name: string) => page.getByRole('button', { name });

test('a visitor writes about a safety concern and gets a number', async ({ page }) => {
  const email = newEmail();
  await page.goto('/contact');
  await expect(heading(page, 'Contact us')).toBeVisible();
  await expectGoodPage(page, 'contact');
  await page
    .getByRole('main')
    .getByRole('link', { name: /^A safety concern/ })
    .click();
  await expect(heading(page, 'A safety concern')).toBeVisible();
  await expectGoodPage(page, 'contact-safety');

  await page.getByLabel('When and where').fill('Monday, at the student union');
  await page.getByLabel('Email').fill('kim@');
  await button(page, 'Send message').click();
  await expect(page.getByText('Three answers need your attention')).toBeVisible();
  await expect(page.getByText('Please choose one answer.')).toBeVisible();
  await expect(page.getByText('Please write a short message.')).toBeVisible();
  await expect(page.getByLabel('Email')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('When and where')).toHaveValue('Monday, at the student union');
  await expectGoodPage(page, 'contact-safety-missing');

  await page.getByText('A meeting', { exact: true }).click();
  await page.getByLabel('Email').fill(email);
  await page
    .getByRole('textbox', { name: 'Message' })
    .fill('A person followed me after we met. I am safe now.');
  await button(page, 'Send message').click();
  await expect(heading(page, 'Thank you for telling us.')).toBeVisible();
  await expect(page.getByText(/^C-\d+$/)).toBeVisible();
  expect(page.url()).not.toContain('kim');
  await expectGoodPage(page, 'contact-sent');

  const [letter] = await rows(`select reason, words from app.cases where contact = '${email}'`);
  expect(letter.reason).toBe('safety');
  expect(letter.words).toContain('A person followed me after we met. I am safe now.');
  expect(letter.words).toContain('What is it about?: A meeting');
});

for (const topic of ['exchange', 'account', 'privacy', 'accessibility', 'security']) {
  test(`the contact form about ${topic} has no problems`, async ({ page }) => {
    await page.goto(`/contact/${topic}`);
    await expect(button(page, 'Send message')).toBeVisible();
    await expectGoodPage(page, `contact-${topic}`);
  });
}
for (const topic of ['legal', 'press', 'partnership', 'other']) {
  test(`the contact form about ${topic} can be sent`, async ({ page }) => {
    const email = newEmail();
    await page.goto(`/contact/${topic}`);
    for (const field of await page.getByRole('textbox').all()) await field.fill('Example');
    for (const group of await page.locator('fieldset').all()) {
      await group.locator('label').first().click();
    }
    await page.getByLabel('Email').fill(email);
    await button(page, 'Send message').click();
    await expect(heading(page, 'Thank you. We received your message.')).toBeVisible();
    expect(await rows(`select reason from app.cases where contact = '${email}'`)).toEqual([
      { reason: topic },
    ]);
  });
}

test('a visitor asks us to remove a private image', async ({ page }) => {
  const contact = newEmail();
  await page.goto('/help');
  await page
    .getByRole('main')
    .getByRole('link', { name: /^Remove a private image/ })
    .click();
  await expect(heading(page, 'Remove a private image')).toBeVisible();
  await expectGoodPage(page, 'image');
  await button(page, 'Send request').click();
  await expect(page.getByText('Please tell us where it is so that we can find it.')).toBeVisible();
  await expectGoodPage(page, 'image-missing');

  await page.getByLabel('Where is the image?').fill('A photo in the listing "Blue dress"');
  await page.getByLabel('How can we reach you?').fill(contact);
  await page.getByLabel('The person in the image may be under 18').check();
  await page.getByLabel(/^I believe in good faith/).check();
  await page.getByLabel('Your signature').fill('Kim Example');
  await button(page, 'Send request').click();
  await expect(heading(page, 'We received your request.')).toBeVisible();
  await expect(page.getByText(/I-\d+/)).toBeVisible();
  await expectGoodPage(page, 'image-sent');
  expect(
    await rows(`select kind, may_be_minor from app.cases where contact = '${contact}'`),
  ).toEqual([{ kind: 'image', may_be_minor: true }]);
});

test('a student asks for a campus', async ({ page }) => {
  const email = newEmail();
  await page.goto('/campuses');
  await page.getByRole('main').getByRole('link', { name: 'Request your campus' }).first().click();
  await expect(heading(page, 'Request your campus')).toBeVisible();
  await expectGoodPage(page, 'campus');
  await page.getByLabel('Name of your university').fill('Example State University');
  await page.getByLabel('Your school email').fill(email);
  await page.getByLabel(/^I would like to help/).check();
  await button(page, 'Send request').click();
  await expect(heading(page, 'Thank you for your request.')).toBeVisible();
  await expectGoodPage(page, 'campus-sent');
  expect(
    await rows(`select school, wants_to_help from app.campus_requests where email = '${email}'`),
  ).toEqual([{ school: 'Example State University', wants_to_help: true }]);
});

test('a student without the app deletes the account with a code', async ({ page }) => {
  const email = await newAccount();
  await page.goto('/help');
  await page
    .getByRole('main')
    .getByRole('link', { name: /^Delete Account/ })
    .click();
  await expect(heading(page, 'Delete Account')).toBeVisible();
  await expectGoodPage(page, 'delete');

  await page.getByLabel('School email').fill('kim@gmail.com');
  await button(page, 'Send my code').click();
  await expect(
    page.getByText('Please use the school email address of your account.'),
  ).toBeVisible();
  await page.getByLabel('School email').fill(email);
  await page.getByLabel('I understand that a deleted account cannot be restored').check();
  await button(page, 'Send my code').click();
  await expect(heading(page, 'Enter the code')).toBeVisible();
  expect(page.url()).not.toContain('student');
  await expectGoodPage(page, 'delete-code');

  await page.getByLabel('Six-digit code').fill('000000');
  await button(page, 'Delete my account').click();
  await expect(page.getByText('This code is not correct')).toBeVisible();
  await page.getByLabel('Six-digit code').fill((await codeFor(email)) ?? '');
  await button(page, 'Delete my account').click();
  await expect(heading(page, 'Your account has been deleted')).toBeVisible();
  await expectGoodPage(page, 'delete-done');
  expect(await rows(`select id from auth.users where email = '${email}'`)).toEqual([]);
});

test('an open exchange stops the deletion', async ({ page }) => {
  const email = await newAccount();
  await rows(`
    with student as (
      insert into app.students (id, campus_id, first_name, last_name, preferred_name, username)
      select users.id, campus.id, 'Kim', 'Example', 'Kim', 'kim.' || left(users.id::text, 8)
      from auth.users, app.campuses campus where email = '${email}' limit 1
      returning id, campus_id
    )
    insert into app.exchanges (campus_id, kind, owner_id, meet_before)
    select campus_id, 'gift', id, now() + interval '2 days' from student`);
  await page.goto('/delete-account');
  await page.getByLabel('School email').fill(email);
  await page.getByLabel('I understand that a deleted account cannot be restored').check();
  await button(page, 'Send my code').click();
  await expect(heading(page, 'Enter the code')).toBeVisible();
  await page.getByLabel('Six-digit code').fill((await codeFor(email)) ?? '');
  await button(page, 'Delete my account').click();
  await expect(heading(page, 'Please complete your exchanges first')).toBeVisible();
  await expectGoodPage(page, 'delete-open');
  expect(await rows(`select id from auth.users where email = '${email}'`)).toHaveLength(1);
});

test('the page never says if an address has an account', async ({ page }) => {
  await page.goto('/delete-account');
  await page.getByLabel('School email').fill(newEmail());
  await page.getByLabel('I understand that a deleted account cannot be restored').check();
  await button(page, 'Send my code').click();
  await expect(heading(page, 'Enter the code')).toBeVisible();
  await expect(page.getByText(/^If this address has an account/)).toBeVisible();
});

test('without internet the answers stay, and the visitor can send again', async ({
  page,
  context,
}) => {
  await page.goto('/contact/other');
  await page.getByLabel('Your name').fill('Kim Example');
  await page.getByLabel('Email').fill(newEmail());
  await page.getByRole('textbox', { name: 'Message' }).fill('Hello');
  await context.setOffline(true);
  await button(page, 'Send message').click();
  await expect(page.getByText('We could not send this')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Message' })).toHaveValue('Hello');
  await context.setOffline(false);
  await button(page, 'Send message').click();
  await expect(heading(page, 'Thank you. We received your message.')).toBeVisible();
});

test('nobody can put their own words on our confirmation page', async ({ page }) => {
  await page.goto('/contact/sent?number=Call+555&topic=gossip');
  await expect(page.getByText('Call 555')).toBeHidden();
});
