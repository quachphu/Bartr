import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { newEmail, rows } from './practice';

async function expectGoodPage(page: Page, name: string) {
  await expect(page).toHaveTitle(/BARTR/);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, help }) => `${id}: ${help}`)).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBe(0);
  const folder = process.env.PICTURES;
  if (folder) {
    const path = `${folder}/${test.info().project.name}-${name}.png`;
    await page.screenshot({ path, fullPage: true });
  }
}
const button = (page: Page, name: string) => page.getByRole('button', { name });
const resume = (name: string, text: string) => ({
  name,
  mimeType: 'application/pdf',
  buffer: Buffer.from(text),
});
const group = (page: Page, name: string) => page.getByRole('group', { name });

test('a person reads a role, applies, reviews and gets a number', async ({ page }) => {
  const email = newEmail();
  await page.goto('/careers');
  await expectGoodPage(page, 'careers');
  await page
    .getByRole('main')
    .getByRole('link', { name: /^Founding Engineer/ })
    .click();
  await expect(page.getByRole('heading', { name: 'Your first 90 days' })).toBeVisible();
  await expectGoodPage(page, 'role');
  await page.getByRole('link', { name: 'Apply for this role' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Apply: Founding Engineer' }),
  ).toBeVisible();
  await expectGoodPage(page, 'apply');

  await page.getByLabel('First name').fill('Alex');
  await page.getByLabel('Resume', { exact: true }).setInputFiles(resume('photo.png', 'x'));
  await button(page, 'Review my application').click();
  await expect(page.getByText('This file could not be used.')).toBeVisible();
  await expect(page.getByText('Please enter your last name.')).toBeVisible();
  await expectGoodPage(page, 'apply-missing');

  await page.getByLabel('Last name').fill('Example');
  await page.getByLabel('Email').fill(email);
  await page
    .getByLabel('Resume', { exact: true })
    .setInputFiles(resume('Alex_Resume.pdf', '%PDF-1.7 made up'));
  await page.getByLabel(/^Please describe something you built/).fill('A clothing calendar.');
  await group(page, 'Where would you like to work?').getByText('Both').click();
  await page.getByLabel('When could you begin?').fill('In May');
  await group(page, 'Are you 18 or older?').getByText('Yes').click();
  await group(page, 'Are you permitted to work').getByText('Yes').click();
  await page.getByLabel('I have read how BARTR uses my application').check();
  await button(page, 'Review my application').click();
  await expect(page.getByRole('heading', { name: 'Please review your application' })).toBeVisible();
  await expect(page.getByText('Alex_Resume.pdf, 1 KB')).toBeVisible();
  await expectGoodPage(page, 'apply-review');
  expect(await rows(`select 1 from app.applications where email = '${email}'`)).toEqual([]);

  await button(page, 'Change my answers').click();
  await expect(page.getByLabel('When could you begin?')).toHaveValue('In May');
  await page.getByLabel('When could you begin?').fill('In June');
  await button(page, 'Review my application').click();
  await expect(page.getByText('In June')).toBeVisible();
  await button(page, 'Send my application').click();
  await expect(
    page.getByRole('heading', { name: 'Thank you. We received your application.' }),
  ).toBeVisible();
  await expect(page.getByText(/^A-\d+$/)).toBeVisible();
  await expectGoodPage(page, 'apply-sent');
  expect(
    await rows(
      `select role, start_on, resume_type, resume_stored_at is not null as has_file from app.applications where email = '${email}'`,
    ),
  ).toEqual([{ role: 'engineer', start_on: 'In June', resume_type: 'pdf', has_file: true }]);
});

test('a file that only looks like a PDF is refused, and every answer stays', async ({ page }) => {
  await page.goto('/careers/apply');
  await page.getByLabel('First name').fill('Alex');
  await page.getByLabel('Last name').fill('Example');
  await page.getByLabel('Email').fill(newEmail());
  await page.getByLabel('Resume', { exact: true }).setInputFiles(resume('a.pdf', 'MZ program'));
  await page.getByLabel('How would you like to contribute?').fill('I organize events.');
  await group(page, 'Where would you like to work?').getByText('Remote').click();
  await page.getByLabel('When could you begin?').fill('Now');
  await group(page, 'Are you 18 or older?').getByText('Yes').click();
  await group(page, 'Are you permitted to work').getByText('No').click();
  await page.getByLabel('I have read how BARTR uses my application').check();
  await button(page, 'Review my application').click();
  await button(page, 'Send my application').click();
  await expect(page.getByText('This file could not be used')).toBeVisible();
  await expect(page.getByLabel('When could you begin?')).toHaveValue('Now');
});
