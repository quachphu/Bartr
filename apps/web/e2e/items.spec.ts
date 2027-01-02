import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { newItem } from './practice';

test('a shared link shows the item, the whole price, and nothing about the owner', async ({
  page,
}) => {
  const { id, remove } = await newItem({ sell: { cents: 3800 } });
  await page.goto(`/items/${id}`);

  await expect(page.getByRole('heading', { level: 1, name: 'Camel wool coat' })).toBeVisible();
  await expect(page.getByText(/^\$\d+\.\d\d$/)).toBeVisible();
  await expect(page.getByText('The total price, including the service fee')).toBeVisible();
  await expect(page.getByRole('definition').first()).toHaveText('S');
  await expect(page.getByText('Width 19 in, length 42 in')).toBeVisible();
  await expect(page.getByText('For sale')).toBeVisible();
  const photo = page.getByRole('img', { name: 'Camel wool coat' });
  await expect(photo).toBeVisible();
  expect(await photo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);

  // The words of the owner can hold a name or a place, so they stay in the app.
  expect(await page.content()).not.toMatch(/Priya|library|csulb\.edu/i);
  // Messages show a small picture of a link. Search engines do not keep the items of students.
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    'content',
    'Camel wool coat',
  );
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    /listing-photos/,
  );
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);

  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);

  await page.getByRole('main').getByRole('link', { name: 'Join early access' }).click();
  await expect(page).toHaveURL('/early-access');

  // The student takes the item away, and the link says so.
  await remove();
  expect((await page.goto(`/items/${id}`))?.status()).toBe(404);
  await expect(page.getByText('the item may already have a new owner')).toBeVisible();
});

test('an item without a price says how it can be exchanged', async ({ page }) => {
  const { id } = await newItem({ swap: { kinds: ['Anything'], sizes: ['M'], wish: '' } });
  await page.goto(`/items/${id}`);
  await expect(page.getByText('Swap only')).toBeVisible();
  await expect(page.getByText('The total price, including the service fee')).toBeHidden();
});

test('a broken link is not an error page', async ({ page }) => {
  for (const id of ['nothing', '00000000-0000-4000-8000-000000000000']) {
    expect((await page.goto(`/items/${id}`))?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'We could not find this page' })).toBeVisible();
  }
});
