/**
 * One source of design values for the phone app and the website.
 *
 * PLACEHOLDER VALUES. They are plain greys on purpose: BARTR has no approved
 * look yet. When the Figma variables are approved, copy them here and keep the
 * names the same in both places (Figma `color/bg/primary` = `color.bgPrimary`).
 */

export type ColorScheme = 'light' | 'dark';

export const color = {
  light: {
    bgPrimary: '#FFFFFF',
    bgSecondary: '#F2F2F2',
    textPrimary: '#111111',
    textSecondary: '#595959',
    borderDefault: '#8A8A8A',
  },
  dark: {
    bgPrimary: '#111111',
    bgSecondary: '#1F1F1F',
    textPrimary: '#FFFFFF',
    textSecondary: '#B3B3B3',
    borderDefault: '#767676',
  },
} as const satisfies Record<ColorScheme, Record<string, string>>;

export type ColorName = keyof (typeof color)['light'];

/** Space between things, in points on a phone and pixels on the web. */
export const spacing = {
  none: 0,
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

/** Apple asks for 44 pt and Material for 48 dp, so 48 is safe on both. */
export const minTouchTarget = 48;

/** Milliseconds. Interface motion stays under 300 ms. */
export const duration = { fast: 150, base: 220, slow: 280 } as const;

/** Starts quickly and settles softly. For things that enter the screen. */
export const easeOut = [0.23, 1, 0.32, 1] as const;

const toKebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** Turns the tokens into CSS variables, for example `--color-bg-primary`. */
export function toCssVariables(scheme: ColorScheme): string {
  const colors = Object.entries(color[scheme]).map(
    ([name, value]) => `--color-${toKebab(name)}:${value};`,
  );
  const spaces = Object.entries(spacing).map(([name, value]) => `--spacing-${name}:${value}px;`);
  return [...colors, ...spaces].join('');
}
