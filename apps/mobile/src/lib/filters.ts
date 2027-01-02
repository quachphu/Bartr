import type { Href } from 'expo-router';

import type { Filters, Way } from './backend';
import { listWords } from './item-words';

export const findPlace = (filters: Filters) =>
  `/find?filters=${encodeURIComponent(JSON.stringify(filters))}` as Href & string;

/** The filters of an address. A broken one shows all items. The backend checks every answer again. */
export function filtersFrom(text: string | undefined): Filters {
  try {
    const filters: unknown = JSON.parse(text ?? '{}');
    return typeof filters === 'object' && filters !== null && !Array.isArray(filters)
      ? (filters as Filters)
      : {};
  } catch {
    return {};
  }
}

const plural = (type: string) =>
  /s$/.test(type)
    ? type === 'Dress'
      ? 'Dresses'
      : type
    : type === 'Other'
      ? 'Other items'
      : `${type}s`;

const wayTitles: Record<Way, string> = {
  sell: 'Items to buy',
  swap: 'Items to swap',
  borrow: 'Items to borrow',
  gift: 'Free items',
};
const wayNames: Record<Way, string> = {
  sell: 'to buy',
  swap: 'swap',
  borrow: 'to borrow',
  gift: 'free',
};

/** The name of a page that shows one thing. Several choices together are only "Items". */
export function searchTitle(filters: Filters): string {
  const { types = [], ways = [], my_sizes } = filters;
  const answers = types.length + ways.length + Number(my_sizes === true);
  if (answers === 0) return 'New on campus';
  if (answers > 1) return 'Items';
  if (types[0]) return plural(types[0]);
  if (my_sizes) return 'In my sizes';
  return wayTitles[ways[0] ?? 'swap'];
}

const capital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

export function searchName(filters: Filters): string {
  const { words, types = [], sizes = [], ways = [], conditions = [], my_sizes } = filters;
  const parts = [
    words,
    types.length > 0 && listWords(types.map(plural), 'or'),
    sizes.length > 0 && `size ${listWords(sizes, 'or')}`,
    my_sizes && 'my sizes',
    ways.length > 0 &&
      listWords(
        ways.map((way) => wayNames[way]),
        'or',
      ),
    conditions.length > 0 &&
      listWords(
        conditions.map((words) => words.toLowerCase()),
        'or',
      ),
  ];
  return capital(parts.filter(Boolean).join(', '));
}

/** How many answers of the filter sheet are in use. The type is the title of the page instead. */
export const chosenFilters = ({ sizes = [], ways = [], conditions = [], my_sizes }: Filters) =>
  sizes.length + ways.length + conditions.length + Number(my_sizes === true);

/** The backend stops counting after 100. */
export function countWords(count: number): string {
  if (count > 100) return 'More than 100 items';
  if (count === 0) return 'No items';
  return count === 1 ? '1 item' : `${String(count)} items`;
}
