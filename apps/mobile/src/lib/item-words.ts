export {
  detailRows,
  loanPrice,
  measurementWords,
  priceWords,
  sizeNotSure,
  sizeWords,
  wayWords,
} from '@bartr/content';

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
