// Compares the finished app with Figma. Every address of the app names its Figma screens, and every
// button of those screens is in the app or has a written reason in built-screens.json.
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
const map = read('figma-map.json');
const { routes, renamed, leftOut } = read('built-screens.json');

const app = new URL('../../apps/mobile/src/', import.meta.url).pathname;
const files = globSync('**/*.{ts,tsx}', { cwd: app });
const routeFiles = files
  .filter((file) => file.startsWith('app/') && !file.endsWith('_layout.tsx'))
  .map((file) => file.slice('app/'.length).replace(/\.tsx?$/, ''));
// The help and the policies, which the app shows too.
const shared = new URL('../../packages/content/src/', import.meta.url).pathname;
const sources = [
  ...files.map((file) => ({ file, text: readFileSync(app + file, 'utf8') })),
  ...globSync('*.ts', { cwd: shared }).map((file) => ({
    file: `packages/content/src/${file}`,
    text: readFileSync(shared + file, 'utf8'),
  })),
];
const code = sources.map(({ text }) => text).join('\n');
/** Only a whole piece of text counts, in quotes or between tags. A part of another word does not. */
const inApp = (words) => new RegExp(`['"\`>]\\s*${RegExp.escape(words)}\\s*['"\`<]`).test(code);

test('every address of the app names its Figma screens, or says why it has none', () => {
  assert.deepEqual(routeFiles.sort(), Object.keys(routes).sort());
  for (const [route, screens] of Object.entries(routes)) {
    if (typeof screens === 'string') continue;
    for (const id of screens) assert.ok(map[id], `${route}: Figma has no screen ${id}`);
  }
});

test('every button of a built Figma screen is in the app, or has a reason', () => {
  const missing = [];
  const used = new Set();
  for (const id of new Set(Object.values(routes).filter(Array.isArray).flat())) {
    for (const button of Object.keys(map[id].buttons)) {
      if (['Back', 'Close', 'Tap outside to close'].includes(button)) continue;
      const reason = leftOut[id]?.[button] ?? leftOut.everywhere[button];
      if (reason) used.add(leftOut[id]?.[button] ? `${id} ${button}` : `everywhere ${button}`);
      else if (!inApp(renamed[button] ?? button)) missing.push(`${id} ${map[id].name}: ${button}`);
    }
  }
  assert.deepEqual(missing, []);
  const reasons = Object.entries(leftOut).flatMap(([id, buttons]) =>
    Object.keys(buttons).map((button) => `${id} ${button}`),
  );
  assert.deepEqual(
    reasons.filter((reason) => !used.has(reason)),
    [],
    'these reasons are not needed any more',
  );
});

test('every address of the app can be reached from another screen', () => {
  const targets = files.flatMap((file) =>
    [...readFileSync(app + file, 'utf8').matchAll(/['"`](\/[^'"`\s]*)['"`]/g)].map(([, to]) => ({
      file,
      to: to.split('?')[0],
    })),
  );
  const lost = Object.keys(routes).filter((route) => {
    // A plus sign: the system opens it, never a button.
    if (route.startsWith('+')) return false;
    const address = `/${route}`.replace(/\/\([^)]+\)/, '').replace(/\/?index$/, '') || '/';
    const pattern = address
      .split(/\[\w+\]/)
      .map(RegExp.escape)
      .join('[^/]+');
    return !targets.some(
      ({ file, to }) => file !== `app/${route}.tsx` && new RegExp(`^${pattern}$`).test(to),
    );
  });
  assert.deepEqual(lost, []);
});

// The word list of docs/design/ux-checklist.md. Comments and icon names are not words of the app.
const neverSay =
  /\b(wallet|balance|deposits?|(?<!no )late fees?|(?<!no )penalty|(?<!not )insurance|insured|(?<!Not a )guarantee|guarantees|(?<!not )guaranteed|cash out|payout|KYC|verified identity|identity confirmed|buyer protection)\b/i;

test('the app never uses a word that promises too much', () => {
  const found = sources.flatMap(({ file, text }) =>
    text
      .replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/.*$/gm, '')
      .replace(/icon: '\w+'/g, '')
      .split('\n')
      .filter((line) => neverSay.test(line))
      .map((line) => `${file}: ${line.trim()}`),
  );
  assert.deepEqual(found, []);
});
