/** What everybody may read about an item. The app and the website say it with the same words. */
export type Way = 'sell' | 'swap' | 'borrow' | 'gift';

export type ItemFacts = {
  readonly size: string;
  readonly size_is_estimate: boolean;
  readonly measurements: {
    readonly width?: number;
    readonly length?: number;
    readonly sleeve?: number;
  };
  readonly condition: string;
  readonly color: string;
  readonly material: string | null;
  readonly brand: string | null;
  readonly ways: readonly Way[];
  readonly price: { readonly total_cents: number } | null;
};

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export const showMoney = (cents: number) => dollars.format(cents / 100);

type Sized = Pick<ItemFacts, 'size' | 'size_is_estimate'>;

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
export function priceWords({ ways, price }: Pick<ItemFacts, 'ways' | 'price'>): string {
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

export function measurementWords(measurements: ItemFacts['measurements']): string {
  const sides = (['width', 'length', 'sleeve'] as const).flatMap((side) => {
    const value = measurements[side];
    return value === undefined ? [] : [`${side} ${String(value)} in`];
  });
  const words = sides.join(', ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

type Details = Sized &
  Pick<ItemFacts, 'condition' | 'color' | 'material' | 'brand' | 'measurements'>;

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
