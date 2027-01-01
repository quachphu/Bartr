import type { IconName } from '@bartr/design-tokens';

import type { Measurements, SizeGroup, Sizes } from '@/lib/backend';

const numbers = (from: number, to: number, step = 1) =>
  Array.from({ length: Math.round((to - from) / step) + 1 }, (_, index) =>
    String(from + index * step),
  );

export const mostSizes = 4;
export const shoeSystems = ['US women’s', 'US men’s', 'EU', 'UK'];

/** Each system has its own numbers, so they are never mixed. */
export const shoeSizes = (system: string | undefined) =>
  ({ EU: numbers(34, 50, 0.5), UK: numbers(2, 15, 0.5) })[system ?? ''] ?? numbers(4, 16, 0.5);

type Question = { readonly group: SizeGroup; readonly label: string; readonly options: string[] };
type SizePage = {
  readonly title: string;
  readonly text: string;
  readonly icon: IconName;
  readonly questions: readonly Question[];
};

const usual = 'Select every size that usually fits you.';

/** Figma 1.13 to 1.16. */
export const sizePages = {
  tops: {
    title: 'Tops, dresses and coats',
    text: usual,
    icon: 'hanger',
    questions: [
      {
        group: 'tops',
        label: 'Letter sizes',
        options: ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', '5XL'],
      },
      {
        group: 'us_women',
        label: 'Number sizes, US women’s',
        options: ['00', ...numbers(0, 24, 2)],
      },
      { group: 'chest', label: 'Chest sizes, US men’s, in inches', options: numbers(34, 54, 2) },
    ],
  },
  trousers: {
    title: 'Trousers and jeans',
    text: usual,
    icon: 'ruler',
    questions: [
      { group: 'waist', label: 'Waist, in inches', options: numbers(23, 44) },
      { group: 'length', label: 'Length, in inches', options: numbers(26, 36) },
    ],
  },
  shoes: {
    title: 'Shoes',
    text: `Half sizes are included. ${usual}`,
    icon: 'ruler',
    questions: [
      { group: 'shoe_system', label: 'Size system', options: shoeSystems },
      { group: 'shoes', label: 'Size', options: [] },
      { group: 'shoe_width', label: 'Width', options: ['Narrow', 'Regular', 'Wide', 'Extra wide'] },
    ],
  },
  shirts: {
    title: 'Shirts with a collar',
    text: 'You find both numbers on the label inside the collar.',
    icon: 'hanger',
    questions: [
      { group: 'collar', label: 'Collar, in inches', options: numbers(13.5, 20, 0.5) },
      { group: 'sleeve', label: 'Sleeve, in inches', options: numbers(30, 38) },
    ],
  },
} as const satisfies Record<string, SizePage>;

export type SizePageId = keyof typeof sizePages;
export const isSizePage = (id: string): id is SizePageId => Object.hasOwn(sizePages, id);

const list = (...groups: (readonly string[] | undefined)[]) =>
  groups.flatMap((group) => group ?? []).join(', ');
const pair = (first: readonly string[] | undefined, second: readonly string[] | undefined) =>
  [list(first), list(second)].filter(Boolean).join(' × ');

/** The short text behind each row, such as "S, M, 6" or "28, 29 × 30". */
export function sizeSummary(id: SizePageId, sizes: Sizes): string {
  const text = {
    tops: list(sizes.tops, sizes.us_women, sizes.chest),
    trousers: pair(sizes.waist, sizes.length),
    shoes: sizes.shoes?.length ? `${list(sizes.shoe_system)} ${list(sizes.shoes)}`.trim() : '',
    shirts: pair(sizes.collar, sizes.sleeve),
  }[id];
  return text || 'Not added';
}

export const measureFields = [
  { key: 'chest', label: 'Chest' },
  { key: 'waist', label: 'Waist' },
  { key: 'hips', label: 'Hips' },
  { key: 'inside_leg', label: 'Inside leg' },
] as const satisfies readonly { key: keyof Measurements; label: string }[];

/** A number from the text field. Undefined is empty, null is not a possible measurement. */
export function readMeasure(text: string): number | null | undefined {
  const clean = text.trim().replace(',', '.');
  if (clean === '') return undefined;
  const value = Number(clean);
  return Number.isFinite(value) && value >= 1 && value <= 300 ? Math.round(value * 10) / 10 : null;
}
