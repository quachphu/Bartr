import { AxeBuilder } from '@axe-core/playwright';
import { test as base, expect, type Page } from '@playwright/test';

import { backendAddress } from './addresses';

type Backend = { url: string; codes: Map<string, string> };

async function openBackend(everything: boolean) {
  const { startBackend } = await import('../../../tools/dev/backend.mjs');
  const codes = new Map<string, string>();
  const backend = await startBackend({
    port: 0,
    everything,
    onCode: (email, code) => void codes.set(email, code),
  });
  return { ...backend, codes };
}

/** `student` is a page with an empty phone. Its codes come from the practice backend of this worker. */
export const test = base.extend<
  { everything: boolean; backend: Backend },
  { backends: { free: Backend; all: Backend } }
>({
  everything: [false, { option: true }],
  backends: [
    // eslint-disable-next-line no-empty-pattern -- Playwright needs the braces, also when nothing is used
    async ({}, run) => {
      const [free, all] = await Promise.all([openBackend(false), openBackend(true)]);
      await run({ free, all });
      await Promise.all([free.close(), all.close()]);
    },
    { scope: 'worker' },
  ],
  backend: async ({ page, backends, everything }, run) => {
    const backend = everything ? backends.all : backends.free;
    await page.route(`${backendAddress}/**`, (route) =>
      route.continue({ url: route.request().url().replace(backendAddress, backend.url) }),
    );
    await run(backend);
  },
});

let count = 0;
/** A new student each time, so tests never meet each other. */
export const newEmail = () => {
  count += 1;
  return `student${String(process.pid)}x${String(count)}@student.csulb.edu`;
};

export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

let pictures = 0;
/** `PICTURES=<folder> npm run test:app` keeps a picture of every screen, to look at them. */
async function savePicture(page: Page) {
  const folder = process.env.PICTURES;
  if (!folder) return;
  pictures += 1;
  await page.waitForFunction(() =>
    [...document.images].every(({ complete, naturalWidth }) => complete && naturalWidth > 0),
  );
  // Two frames of the browser, so the picture shows the finished screen.
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
  const name = `${test.info().project.name}-${String(process.pid)}-${String(pictures).padStart(3, '0')}.png`;
  await page.screenshot({ path: `${folder}/${name}` });
}

/** One screen: nothing is cut off at the side, every control has a name, and the contrast is good. */
export async function expectGoodScreen(page: Page) {
  // Judge the finished screen, not the middle of a movement.
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.allSettled(document.getAnimations().map(({ finished }) => finished));
  });
  await savePicture(page);

  // Small buttons and chips look 44 high. On a phone `hitSlop` makes them 48, which a browser cannot
  // see. controls.test.tsx checks that part.
  const tooSmall = await page.evaluate(() =>
    [
      ...document.querySelectorAll(
        'button, [role=button], [role=tab], [role=radio], [role=checkbox], [role=switch], input',
      ),
    ]
      .map((part) => ({ part, box: part.getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0 && (box.height < 43.5 || box.width < 43.5))
      .map(
        ({ part, box }) =>
          `${part.getAttribute('aria-label') ?? part.textContent ?? ''}: ${String(Math.round(box.width))} x ${String(Math.round(box.height))}`,
      ),
  );
  expect(tooSmall, 'smaller than a finger').toEqual([]);
  const tooWide = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(tooWide, 'the screen scrolls sideways').toBe(false);
  const { violations } = await new AxeBuilder({ page })
    // These rules are about websites. A phone app has no page regions and no Tab key for scrolling.
    .disableRules([
      'scrollable-region-focusable',
      // It reads two lines of a row without a space between them, so "Tops, S" looks wrong to it.
      'label-content-name-mismatch',
      'landmark-one-main',
      'region',
      'page-has-heading-one',
      'document-title',
      'html-has-lang',
    ])
    .analyze();
  expect(
    violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join(' | ')}`),
  ).toEqual([]);
}

export { expect };
