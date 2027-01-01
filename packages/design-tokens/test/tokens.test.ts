import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  color,
  duration,
  minTouchTarget,
  toCssTextClasses,
  toCssVariables,
  type ColorScheme,
} from '../src/index.ts';

const schemes: ColorScheme[] = ['light', 'dark'];

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light = 0, dark = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

test('light and dark have the same color names', () => {
  assert.deepEqual(Object.keys(color.light), Object.keys(color.dark));
});

for (const scheme of schemes) {
  const c = color[scheme];

  const pages = [c.bgPrimary, c.bgSurface, c.bgSecondary, c.bgTertiary];
  // Each pair: words, then what is behind them.
  const readable: [string, string][] = [
    ...[c.textPrimary, c.textSecondary].flatMap((text) =>
      pages.map((page): [string, string] => [text, page]),
    ),
    [c.textAccent, c.bgPrimary],
    [c.textAccent, c.bgSurface],
    [c.textInverse, c.actionPrimary],
    [c.textInverse, c.actionPrimaryPressed],
    [c.textInverse, c.actionAccent],
    [c.textOnPhoto, c.bgCamera],
    [c.statusSuccessText, c.statusSuccessBg],
    [c.statusWarningText, c.statusWarningBg],
    [c.statusErrorText, c.statusErrorBg],
    [c.statusInfoText, c.statusInfoBg],
  ];

  test(`${scheme}: text is readable on its background (4.5:1)`, () => {
    for (const [text, background] of readable) {
      const ratio = contrast(text, background);
      assert.ok(ratio >= 4.5, `${text} on ${background} is ${ratio.toFixed(2)}:1`);
    }
  });

  test(`${scheme}: borders of fields and the focus ring can be seen (3:1)`, () => {
    for (const border of [c.borderDefault, c.borderStrong, c.borderFocus]) {
      for (const background of [c.bgPrimary, c.bgSurface, c.bgSecondary]) {
        const ratio = contrast(border, background);
        assert.ok(ratio >= 3, `${border} on ${background} is ${ratio.toFixed(2)}:1`);
      }
    }
  });
}

test('touch targets and motion stay inside the platform limits', () => {
  assert.ok(minTouchTarget >= 48);
  assert.ok(Math.max(...Object.values(duration)) < 300);
});

test('CSS variable names match the Figma names', () => {
  assert.match(toCssVariables('light'), /--color-bg-primary:#FCFAF5;/);
  assert.match(toCssVariables('light'), /--color-action-primary-pressed:#543D30;/);
  assert.match(toCssVariables('dark'), /--space-16:16px;/);
});

test('website text uses phone sizes first and the larger sizes on a wide screen', () => {
  const css = toCssTextClasses();
  const [phone = '', wide = ''] = css.split('@media');

  assert.match(
    phone,
    /\.text-h1\{font-family:var\(--font-libre-caslon-display\)[^}]*font-size:2\.5rem/,
  );
  assert.match(wide, /\.text-h1\{[^}]*font-size:3\.75rem;line-height:1\.1333/);
  assert.ok(
    !/font-size:[\d.]+px/.test(css),
    'sizes are in rem, so the text setting of the browser works',
  );
});
