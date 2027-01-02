import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const pages = [
  ...['/', '/about', '/impact', '/press', '/how-it-works', '/safety', '/campuses', '/early-access'],
  ...['/help', '/policies', '/policies/terms', '/policies/privacy', '/policies/guidelines'],
  ...['/accessibility', '/this-page-does-not-exist', '/policies/private-images'],
  ...['/careers', '/careers/engineer', '/careers/designer', '/careers/gtm', '/careers/growth'],
  ...['/careers/apply', '/careers/engineer/apply', '/careers/your-application'],
  ...['/contact', '/campuses/request', '/remove-image', '/delete-account'],
];

async function internalLinks(page: Page): Promise<string[]> {
  const links = await page
    .getByRole('link')
    .evaluateAll((all) => all.map((link) => (link as HTMLAnchorElement).href));
  const here = new URL(page.url()).origin;
  // A link with # stays on the same page, for example "Skip to the content".
  return [...new Set(links.filter((link) => link.startsWith(here) && !link.includes('#')))];
}

test('the home page says what BARTR is and leads to early access', async ({ page }) => {
  await page.goto('/');

  await expect(
    page.getByRole('heading', { level: 1, name: 'Good clothes, passed on by hand' }),
  ).toBeVisible();
  await page.getByRole('main').getByRole('link', { name: 'Join early access' }).first().click();
  await expect(page).toHaveURL('/early-access');
});

test('the menu opens a page, and closes on a phone', async ({ page, isMobile }) => {
  await page.goto('/');
  if (isMobile) await page.getByLabel('Menu').click();
  const menu = page.getByRole('navigation', { name: isMobile ? 'All pages' : 'Main' });
  await menu.getByRole('link', { name: 'Safety' }).click();

  await expect(page).toHaveURL('/safety');
  if (isMobile) await expect(menu).toBeHidden();
  else
    await expect(menu.getByRole('link', { name: 'Safety' })).toHaveAttribute(
      'aria-current',
      'page',
    );
});

test('an address that does not exist gives a 404 and a way back', async ({ page }) => {
  const response = await page.goto('/this-page-does-not-exist');

  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole('heading', { level: 1, name: 'We could not find this page' }),
  ).toBeVisible();
  await page.getByRole('main').getByRole('link', { name: 'Join early access' }).click();
  await expect(page).toHaveURL('/early-access');
});

for (const address of pages) {
  test(`${address}: every link opens a page that exists`, async ({ page, request }) => {
    await page.goto(address);
    const links = await internalLinks(page);

    expect(links.length).toBeGreaterThan(0);
    for (const link of links) expect((await request.get(link)).status(), link).toBe(200);
  });

  test(`${address}: no accessibility problems that a computer can find`, async ({ page }) => {
    await page.goto(address);

    const { violations } = await new AxeBuilder({ page }).analyze();

    expect(violations.map(({ id, help }) => `${id}: ${help}`)).toEqual([]);
  });

  test(`${address}: nothing is wider than the screen, also with large text`, async ({ page }) => {
    await page.goto(address);
    await page.addStyleTag({ content: 'html { font-size: 200%; }' });

    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );

    expect(extra).toBe(0);
  });

  test(`${address}: everything to press is at least 44 high`, async ({ page }) => {
    await page.goto(address);
    const small = await page
      .locator('a:visible, button:visible')
      .evaluateAll((all) =>
        all
          .filter((element) => element.getBoundingClientRect().height < 44)
          .map((element) => element.textContent),
      );

    expect(small).toEqual([]);
  });
}

test('the keyboard can skip the menu', async ({ page }) => {
  await page.goto('/early-access');
  await page.keyboard.press('Tab');

  await expect(page.getByRole('link', { name: 'Skip to the content' })).toBeFocused();
});

test('the browser is told to protect the visitor', async ({ request }) => {
  const headers = (await request.get('/early-access')).headers();
  const policy = headers['content-security-policy'];

  expect(policy).toContain("frame-ancestors 'none'");
  expect(policy).toContain('frame-src https://docs.google.com');
  expect(policy).toContain("object-src 'none'");
  expect(policy).toContain("base-uri 'self'");
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['x-powered-by']).toBeUndefined();
});
