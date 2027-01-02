import { AxeBuilder } from '@axe-core/playwright';
import { test as base, expect, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

import { backendAddress } from './addresses';
import { photoFile } from './photo-file.mjs';

export type Backend = {
  url: string;
  codes: Map<string, string>;
  /** What a person of our team does in the database. */
  team: (sql: string, values?: unknown[]) => Promise<void>;
  stripe: {
    says: (
      what: 'open' | 'checking' | 'ready' | 'asks' | 'paused' | 'refused' | 'nothing',
      questions?: string[],
    ) => void;
    accounts: () => number;
    /** What the card of a buyer answers, and Stripe with it. */
    card: (what: 'good' | 'refused' | 'away') => void;
    /** What the bank of a seller does with a withdrawal. */
    bank: (what: 'pays' | 'returns') => void;
    /** The student adds another bank account on the page of Stripe. */
    changeBank: (last4: string) => void;
    dispute: (status: 'needs_response' | 'under_review' | 'won' | 'lost') => Promise<void>;
    /** A bank ends its holds after some days. */
    endHolds: () => void;
  };
  /** One minute of our worker. */
  work: () => Promise<void>;
  /** What our team sees in the database. */
  rows: (sql: string) => Promise<unknown[]>;
  close: () => Promise<void>;
};

async function openBackend(everything: boolean, aiAnswer?: object) {
  const { startBackend } = await import('../../../tools/dev/backend.mjs');
  const codes = new Map<string, string>();
  const backend = await startBackend({
    port: 0,
    everything,
    ...(aiAnswer && { askAi: async () => aiAnswer }),
    onCode: (email, code) => void codes.set(email, code),
  });
  return { ...backend, codes };
}

/** `student` is a page with an empty phone. Its codes come from the practice backend of this worker. */
export const test = base.extend<
  { everything: boolean; own: boolean; aiAnswer: object | undefined; backend: Backend },
  { backends: { free: Backend; all: Backend } }
>({
  everything: [false, { option: true }],
  /** An empty campus for one test, because published items are visible to everybody on a campus. */
  own: [false, { option: true }],
  aiAnswer: [undefined, { option: true }],
  backends: [
    // eslint-disable-next-line no-empty-pattern -- Playwright needs the braces, also when nothing is used
    async ({}, run) => {
      const [free, all] = await Promise.all([openBackend(false), openBackend(true)]);
      await run({ free, all });
      await Promise.all([free.close(), all.close()]);
    },
    { scope: 'worker' },
  ],
  backend: async ({ page, backends, everything, own, aiAnswer }, run) => {
    const shared = everything ? backends.all : backends.free;
    const backend = own ? await openBackend(everything, aiAnswer) : shared;
    await page.route(`${backendAddress}/**`, (route) =>
      route.continue({ url: route.request().url().replace(backendAddress, backend.url) }),
    );
    await run(backend);
    if (own) await backend.close();
  },
});

let count = 0;
/** A new student each time, so tests never meet each other. */
export const newEmail = () => {
  count += 1;
  return `student${String(process.pid)}x${String(count)}@student.csulb.edu`;
};

export const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true });

/** A button of the sheet, when the page below has one with the same name. `.last()` can still find the one below. */
export const sheetButton = (page: Page, name: string) =>
  page.getByRole('dialog').getByRole('button', { name, exact: true });

export const heading = (page: Page, name: string | RegExp) =>
  page.getByRole('heading', { name, exact: true });

/** A student who joined before the test, on another phone. journey.spec.ts walks through joining itself. */
export async function newMember({ url, codes }: Backend, name: string) {
  const email = newEmail();
  const student = createClient(url, 'practice-key', {
    db: { schema: 'api' },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  await student.auth.signInWithOtp({ email });
  const { data } = await student.auth.verifyOtp({
    email,
    token: codes.get(email)!,
    type: 'email',
  });
  const policy = 'draft';
  const details = { over_18: true, first_name: name, last_name: 'Example', news: false };
  const username = `${name.toLowerCase()}.wears`;
  const joined = await student.rpc('join_v1', {
    p_details: { ...details, username, terms: policy, guidelines: policy, privacy: policy },
  });
  expect(joined.error).toBeNull();
  await student.rpc('accept_promises_v1');
  return { student, session: data.session };
}
export type Student = Awaited<ReturnType<typeof newMember>>['student'];

/** What another student does on another phone. */
export async function call<Answer = object>(student: Student, name: string, values: object) {
  const { data, error } = await student.rpc(name, values);
  expect(error, name).toBeNull();
  return data as Answer;
}

/** Finishes the setup at the practice Stripe. earnings.spec.ts walks through the screens. */
export async function readyToEarn({ stripe }: Backend, student: Student) {
  stripe.says('ready');
  for (const name of ['connect-session', 'earnings-check']) {
    expect((await student.functions.invoke(name, { body: {} })).error, name).toBeNull();
  }
}

/** Puts an item on the campus without the screens. listing.spec.ts walks through them. */
export async function share(
  student: Student,
  item: { title: string; photo?: string; [detail: string]: unknown },
) {
  const { photo: name = 'camel-coat', ...changes } = item;
  const body = await photoFile(name);
  const [front, back] = await Promise.all(
    ['front', 'back'].map(async (part) => {
      const { data } = await student.functions.invoke<{ id: string }>('listing-photos', { body });
      return { id: data!.id, part };
    }),
  );
  const { data, error } = await student.rpc('publish_item_v1', {
    p_key: crypto.randomUUID(),
    p_item: {
      ...{ type: 'Coat', size: 'M', size_is_estimate: false, measurements: {}, color: 'Brown' },
      ...{ material: null, brand: null, description: 'Worn a few times.', condition: 'Good' },
      ...{ photos: [front, back], is_mine_and_genuine: true },
      swap: { kinds: ['Anything'], sizes: ['M'], wish: '' },
      ...changes,
    },
  });
  expect(error).toBeNull();
  return (data as { id: string }).id;
}

/** Logs a new student in on this page. */
export async function becomeMember(page: Page, backend: Backend, name = 'Maya') {
  const { student, session } = await newMember(backend, name);
  await page.goto('/welcome');
  await page.evaluate(
    (text) => localStorage.setItem('sb-127-auth-token', text),
    JSON.stringify(session),
  );
  await page.goto('/home');
  await expect(button(page, 'Add your first item')).toBeVisible();
  return student;
}

let pictures = 0;
/** `PICTURES=<folder> npm run test:app` keeps a picture of every screen, to look at them. */
async function savePicture(page: Page) {
  const folder = process.env.PICTURES;
  if (!folder) return;
  pictures += 1;
  await page.waitForFunction(() =>
    [...document.images]
      // The pages below this one are hidden, and a browser does not load their pictures.
      .filter((image) => image.getBoundingClientRect().width > 0)
      .every(({ complete, naturalWidth }) => complete && naturalWidth > 0),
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
