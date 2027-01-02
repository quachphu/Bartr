import type { Item, ItemMeasurements, Way } from './backend';
import { showMoney } from './money';

type Sized = Pick<Item, 'size' | 'size_is_estimate'>;

/** The student measured the item, because no letter fits well. */
export const sizeNotSure = 'Not sure';
const spaced = (size: string) => size.replace(/\s*\/\s*/, ' / ');

export function sizeWords({ size, size_is_estimate }: Sized): string {
  if (size === sizeNotSure) return 'See measurements';
  return `${size_is_estimate ? 'About' : 'Size'} ${spaced(size)}`;
}

function longSize({ size, size_is_estimate }: Sized): string {
  if (size === sizeNotSure) return 'Please compare the measurements';
  return size_is_estimate ? `About ${spaced(size)}, estimated by the owner` : spaced(size);
}

/** The whole price, or the words that stand in its place. */
export function priceWords({ ways, price }: Pick<Item, 'ways' | 'price'>): string {
  if (!price) return ways.includes('gift') ? 'Free' : 'Swap only';
  const total = showMoney(price.total_cents);
  return ways.includes('borrow') ? `${total} to borrow` : total;
}
export const loanPrice = (cents: number, hours: number) =>
  `${showMoney(cents)} for up to ${String(hours)} hours`;
const wayNames: Record<Way, string> = {
  sell: 'For sale',
  swap: 'Swap',
  borrow: 'To borrow',
  gift: 'Give away',
};
export const wayWords = (ways: readonly Way[]) => ways.map((way) => wayNames[way]).join(', ');

export function measurementWords(measurements: ItemMeasurements): string {
  const sides = (['width', 'length', 'sleeve'] as const).flatMap((side) => {
    const value = measurements[side];
    return value === undefined ? [] : [`${side} ${String(value)} in`];
  });
  const words = sides.join(', ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

type Details = Sized & Pick<Item, 'condition' | 'color' | 'material' | 'brand' | 'measurements'>;

/** The table on the page of an item. Empty details are left out. */
export function detailRows(item: Details): [string, string][] {
  const rows: [string, string | null][] = [
    ['Size', longSize(item)],
    ['Measurements', measurementWords(item.measurements)],
    ['Condition', item.condition],
    ['Material', item.material],
    ['Color', item.color],
    ['Brand', item.brand],
  ];
  return rows.flatMap(([name, value]) => (value ? [[name, value]] : []));
}

export const dayWords = (moment: string) =>
  new Date(moment).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });

const dayNames: Record<string, string> = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
};
/** The days of a meetup. Campus places are open then. */
export const weekDays = Object.entries(dayNames).map(([day, name]) => ({
  day,
  short: name.slice(0, 3),
}));
/** "Tuesday and Thursday", in the order of the week. */
export function weekWords(days: readonly string[]): string {
  const names = Object.keys(dayNames).filter((day) => days.includes(day));
  return listWords(names.map((day) => dayNames[day] ?? day));
}

export function listWords(words: readonly string[], last = 'and'): string {
  if (words.length < 2) return words.join('');
  return `${words.slice(0, -1).join(', ')} ${last} ${words.at(-1) ?? ''}`;
}

export const sizeChips = ['XS', 'S', 'M', 'L', 'XL'] as const;
export const countries = ['Europe', 'United Kingdom', 'Asia', 'Not sure'] as const;
export type Country = (typeof countries)[number];

// Only sizes that mean the same for women and men, or that exist for one of them. Numbers that mean
// two things are missing on purpose. It is a suggestion, and the student always confirms it.
const usual: Record<Country, Record<string, string>> = {
  Europe: {
    ...{ '34': 'XS', '36': 'S', '38': 'M', '40': 'L', '42': 'XL' },
    ...{ '46': 'S', '48': 'M', '50': 'L', '52': 'XL' },
  },
  'United Kingdom': {
    ...{ '6': 'XS', '8': 'S', '10': 'S', '12': 'M', '14': 'L', '16': 'XL' },
    ...{ '36': 'S', '38': 'M', '40': 'M', '42': 'L', '44': 'XL' },
  },
  Asia: { S: 'XS', M: 'S', L: 'M', XL: 'L', XXL: 'XL' },
  'Not sure': {},
};
export const usualSize = (country: Country, label: string): string | undefined =>
  usual[country][label.trim().toUpperCase()];

const shortNames: Record<Country, string> = {
  Europe: 'EU',
  'United Kingdom': 'UK',
  Asia: 'Asia',
  'Not sure': '',
};
/** "M/EU 48": the usual size here, and what the label says. */
export const sizeWithLabel = (size: string, country: Country, label: string) =>
  country === 'Not sure' ? size : `${size}/${shortNames[country]} ${label.trim()}`;
