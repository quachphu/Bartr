/**
 * One source of design values for the phone app and the website.
 *
 * Copied from the Figma file "BARTR", page 01 Design System Tokens, on December 29, 2026.
 * Change a value in Figma first, then here. Names match: Figma `color/bg/primary` is
 * `color.light.bgPrimary`, and Figma `space/16` is `space[16]`.
 */

export { iconStrokeWidth, icons, logo, type IconName } from './icons.ts';

export type ColorScheme = 'light' | 'dark';

export const color = {
  light: {
    bgPrimary: '#FCFAF5',
    bgSurface: '#FFFFFF',
    bgSecondary: '#F6F1E7',
    bgTertiary: '#EBE1D1',
    bgInverse: '#2A1D17',
    bgCamera: '#1A120E',
    textPrimary: '#2A1D17',
    textSecondary: '#6D5646',
    textDisabled: '#8F7863',
    textInverse: '#FCFAF5',
    textOnPhoto: '#FCFAF5',
    textAccent: '#A63E0B',
    actionPrimary: '#2A1D17',
    actionPrimaryPressed: '#543D30',
    actionAccent: '#A63E0B',
    actionDisabled: '#EBE1D1',
    borderSubtle: '#D9CBB6',
    borderDefault: '#8F7863',
    borderStrong: '#2A1D17',
    borderFocus: '#A63E0B',
    borderStitch: '#A2784A',
    markGold: '#A2784A',
    statusSuccessText: '#3C5A3E',
    statusSuccessBg: '#E3EADD',
    statusWarningText: '#775108',
    statusWarningBg: '#F7EBCB',
    statusErrorText: '#8B2626',
    statusErrorBg: '#F6E0DC',
    statusInfoText: '#34506A',
    statusInfoBg: '#E2E8ED',
  },
  dark: {
    bgPrimary: '#1A120E',
    bgSurface: '#2A1D17',
    bgSecondary: '#2A1D17',
    bgTertiary: '#3B2A21',
    bgInverse: '#F6F1E7',
    bgCamera: '#1A120E',
    textPrimary: '#F6F1E7',
    textSecondary: '#D9CBB6',
    textDisabled: '#8F7863',
    textInverse: '#2A1D17',
    textOnPhoto: '#FCFAF5',
    textAccent: '#F0A070',
    actionPrimary: '#F6F1E7',
    actionPrimaryPressed: '#D9CBB6',
    actionAccent: '#F0A070',
    actionDisabled: '#3B2A21',
    borderSubtle: '#543D30',
    borderDefault: '#8F7863',
    borderStrong: '#F6F1E7',
    borderFocus: '#F0A070',
    borderStitch: '#C8A273',
    markGold: '#C8A273',
    statusSuccessText: '#AFC7A6',
    statusSuccessBg: '#22301F',
    statusWarningText: '#E5C274',
    statusWarningBg: '#3A2B0C',
    statusErrorText: '#F0AAA0',
    statusErrorBg: '#451A17',
    statusInfoText: '#AFC5D8',
    statusInfoBg: '#1D2B38',
  },
} as const satisfies Record<ColorScheme, Record<string, string>>;

export type ColorName = keyof (typeof color)['light'];

/** Space between things, in points on a phone and pixels on the web. */
export const space = {
  0: 0,
  2: 2,
  4: 4,
  8: 8,
  12: 12,
  16: 16,
  20: 20,
  24: 24,
  32: 32,
  40: 40,
  48: 48,
  64: 64,
  80: 80,
  96: 96,
  128: 128,
} as const;

/** Rounded corners. */
export const radius = { none: 0, xs: 2, sm: 4, md: 8, lg: 16, full: 999 } as const;

/** Font files are bundled with each app. They are never loaded from another server. */
export const fontFamily = {
  libreCaslonDisplay: 'Libre Caslon Display',
  libreCaslonText: 'Libre Caslon Text',
  hankenGrotesk: 'Hanken Grotesk',
} as const;

export type TextStyle = {
  readonly font: keyof typeof fontFamily;
  readonly weight: 400 | 500 | 600;
  readonly size: number;
  readonly lineHeight: number;
  readonly letterSpacing: number;
};

/** Text styles for the phone app (Figma `app/...`). */
export const appText = {
  display: {
    font: 'libreCaslonDisplay',
    weight: 400,
    size: 40,
    lineHeight: 46,
    letterSpacing: -0.5,
  },
  titleLg: {
    font: 'libreCaslonDisplay',
    weight: 400,
    size: 32,
    lineHeight: 38,
    letterSpacing: -0.3,
  },
  titleMd: { font: 'libreCaslonText', weight: 400, size: 22, lineHeight: 29, letterSpacing: -0.2 },
  titleSm: { font: 'libreCaslonText', weight: 400, size: 18, lineHeight: 25, letterSpacing: 0 },
  body: { font: 'hankenGrotesk', weight: 400, size: 17, lineHeight: 25, letterSpacing: 0 },
  bodyStrong: { font: 'hankenGrotesk', weight: 600, size: 17, lineHeight: 25, letterSpacing: 0 },
  bodySm: { font: 'hankenGrotesk', weight: 400, size: 15, lineHeight: 22, letterSpacing: 0 },
  bodySmStrong: { font: 'hankenGrotesk', weight: 600, size: 15, lineHeight: 22, letterSpacing: 0 },
  button: { font: 'hankenGrotesk', weight: 600, size: 16, lineHeight: 20, letterSpacing: 0 },
  label: { font: 'hankenGrotesk', weight: 500, size: 14, lineHeight: 19, letterSpacing: 0 },
  caption: { font: 'hankenGrotesk', weight: 400, size: 13, lineHeight: 18, letterSpacing: 0 },
  captionStrong: { font: 'hankenGrotesk', weight: 600, size: 13, lineHeight: 18, letterSpacing: 0 },
  tab: { font: 'hankenGrotesk', weight: 500, size: 11, lineHeight: 14, letterSpacing: 0 },
  code: { font: 'hankenGrotesk', weight: 500, size: 28, lineHeight: 34, letterSpacing: 0 },
} as const satisfies Record<string, TextStyle>;

/** Text styles for the website (Figma `web/...`). */
export const webText = {
  display: {
    font: 'libreCaslonDisplay',
    weight: 400,
    size: 84,
    lineHeight: 90,
    letterSpacing: -1.5,
  },
  h1: { font: 'libreCaslonDisplay', weight: 400, size: 60, lineHeight: 68, letterSpacing: -1 },
  h2: { font: 'libreCaslonDisplay', weight: 400, size: 44, lineHeight: 52, letterSpacing: -0.6 },
  h3: { font: 'libreCaslonText', weight: 400, size: 26, lineHeight: 34, letterSpacing: -0.2 },
  bodyLg: { font: 'hankenGrotesk', weight: 400, size: 21, lineHeight: 33, letterSpacing: 0 },
  body: { font: 'hankenGrotesk', weight: 400, size: 18, lineHeight: 29, letterSpacing: 0 },
  label: { font: 'hankenGrotesk', weight: 600, size: 16, lineHeight: 22, letterSpacing: 0 },
  small: { font: 'hankenGrotesk', weight: 400, size: 15, lineHeight: 23, letterSpacing: 0 },
} as const satisfies Record<string, TextStyle>;

/** Apple asks for 44 pt and Material for 48 dp, so 48 is safe on both. */
export const minTouchTarget = 48;

/** Milliseconds. Interface motion stays under 300 ms. */
export const duration = { fast: 150, base: 220, slow: 280 } as const;

/** Starts quickly and settles softly. For things that enter the screen. */
export const easeOut = [0.23, 1, 0.32, 1] as const;

const toKebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** Turns the tokens into CSS variables, for example `--color-bg-primary` and `--space-16`. */
export function toCssVariables(scheme: ColorScheme): string {
  const colors = Object.entries(color[scheme]).map(
    ([name, value]) => `--color-${toKebab(name)}:${value};`,
  );
  const spaces = Object.entries(space).map(([name, value]) => `--space-${name}:${value}px;`);
  const corners = Object.entries(radius).map(([name, value]) => `--radius-${name}:${value}px;`);
  return [...colors, ...spaces, ...corners].join('');
}

/** On a phone the website uses the app's sizes, as the phone frames in Figma do. */
const phoneText: Record<keyof typeof webText, TextStyle> = {
  display: appText.display,
  h1: appText.display,
  h2: appText.titleLg,
  h3: appText.titleMd,
  bodyLg: appText.body,
  body: appText.body,
  label: webText.label,
  small: webText.small,
};

const round = (value: number) => Number(value.toFixed(4));

/** Sizes are in rem, so a visitor who chooses larger text in the browser gets it. */
const textRule = (name: string, style: TextStyle) =>
  `.text-${toKebab(name)}{` +
  `font-family:var(--font-${toKebab(style.font)});font-weight:${style.weight};` +
  `font-size:${round(style.size / 16)}rem;line-height:${round(style.lineHeight / style.size)};` +
  `letter-spacing:${round(style.letterSpacing / style.size)}em}`;

/** Website text as classes, for example `text-h1` and `text-body-lg`. */
export function toCssTextClasses(): string {
  const rules = (styles: Record<string, TextStyle>) =>
    Object.entries(styles)
      .map(([name, style]) => textRule(name, style))
      .join('');
  return `${rules(phoneText)}@media(min-width:900px){${rules(webText)}}`;
}
