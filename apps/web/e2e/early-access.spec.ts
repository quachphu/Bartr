import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const form = 'https://docs.google.com/**';

/** The tests never open or send the real form. Google's page is replaced by a small copy. */
test.beforeEach(async ({ page }) => {
  await page.route(form, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<h1>Example form</h1>' }),
  );
});

test('Google receives nothing until the visitor opens the form', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(new URL(request.url()).hostname));

  await page.goto('/early-access');
  await expect(page.getByRole('heading', { level: 1, name: 'Join early access' })).toBeVisible();

  expect([...new Set(requests)]).toEqual(['localhost']);
});

test('the form opens inside the page', async ({ page }) => {
  await page.goto('/early-access');
  await page.getByRole('button', { name: 'Open the form' }).click();

  const frame = page.frameLocator('iframe[title="Early access sign-up form"]');
  await expect(frame.getByRole('heading', { name: 'Example form' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open the form' })).toBeHidden();
});

test('a form that does not load says so, and can be tried again', async ({ page }) => {
  await page.clock.install();
  await page.route(form, () => new Promise(() => {}));
  await page.goto('/early-access');
  await page.getByRole('button', { name: 'Open the form' }).click();
  await expect(page.getByText('The form is opening')).toBeVisible();

  await page.clock.fastForward('00:20');
  await expect(page.getByRole('heading', { name: 'The form did not open' })).toBeVisible();

  await page.unroute(form);
  await page.route(form, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<h1>Example form</h1>' }),
  );
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(
    page.frameLocator('iframe').getByRole('heading', { name: 'Example form' }),
  ).toBeVisible();
});

test('the form can always be opened in a new tab', async ({ page }) => {
  await page.goto('/early-access');
  const link = page.getByRole('link', { name: 'Open it in a new tab' });

  await expect(link).toHaveAttribute('href', /^https:\/\/docs\.google\.com\/forms\//);
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', /noopener/);
});

test('the open form has no accessibility problems around it', async ({ page }) => {
  await page.goto('/early-access');
  await page.getByRole('button', { name: 'Open the form' }).click();
  await expect(page.locator('iframe')).toBeVisible();

  const { violations } = await new AxeBuilder({ page }).exclude('iframe').analyze();

  expect(violations.map(({ id, help }) => `${id}: ${help}`)).toEqual([]);
});

test('the visitor can read how the answers are used before opening the form', async ({ page }) => {
  await page.goto('/early-access');
  await expect(page.getByText('Until you ask us to remove them')).toBeHidden();

  await page.getByText('How we use your answers').click();

  await expect(page.getByText('Until you ask us to remove them')).toBeVisible();
  await expect(page.getByText('Our team, and Google, which stores the form')).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, help }) => `${id}: ${help}`)).toEqual([]);
});

test('after sending, the visitor sees the confirmation and not an empty area', async ({ page }) => {
  await page.route(form, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: route.request().url().includes('formResponse')
        ? '<h1>Your response has been recorded</h1>'
        : '<div style="height:4800px"></div><a href="/forms/d/e/x/formResponse">Submit</a>',
    }),
  );
  await page.goto('/early-access');
  await page.getByRole('button', { name: 'Open the form' }).click();
  const frame = page.frameLocator('iframe');
  const submit = frame.getByRole('link', { name: 'Submit' });
  await submit.evaluate((link: HTMLElement) => link.click());

  await expect(frame.getByText('Your response has been recorded')).toBeInViewport();
});

test('the page grows with the form, so there is no second scroll bar', async ({ page }) => {
  await page.goto('/early-access');
  await page.getByRole('button', { name: 'Open the form' }).click();

  // The real form is 4952 high on a computer and 5807 on a phone.
  const needed = (page.viewportSize()?.width ?? 0) < 900 ? 5807 : 4952;
  const box = await page.locator('iframe').boundingBox();
  expect(box?.height).toBeGreaterThanOrEqual(needed);
});
