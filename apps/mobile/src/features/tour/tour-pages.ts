import type { PriceRule, Start } from '@/lib/backend';

/** What the tour may speak about. A part that is switched off is never mentioned. */
export type TourOptions = {
  readonly borrowing: boolean;
  /** Null while nothing can be paid. */
  readonly prices: { readonly purchase: PriceRule; readonly loan?: PriceRule } | null;
};

export const freeTour: TourOptions = { borrowing: false, prices: null };

/** Without an answer from the backend, the tour shows only the free parts. */
export function tourOptions(start: Start | undefined): TourOptions {
  const purchase = start?.prices?.purchase;
  if (!start?.switches.paid_deals || !purchase) return freeTour;
  const loan = start.prices?.loan;
  return {
    borrowing: start.switches.borrowing && loan !== undefined,
    prices: loan ? { purchase, loan } : { purchase },
  };
}

type Page = { readonly id: string; readonly part: string; readonly needs?: 'prices' | 'borrowing' };

const allPages = [
  { id: 'ways', part: 'ways' },
  { id: 'list', part: 'list' },
  { id: 'list-done', part: 'list' },
  { id: 'earn', part: 'list', needs: 'prices' },
  { id: 'buy', part: 'buy', needs: 'prices' },
  { id: 'buy-done', part: 'buy', needs: 'prices' },
  { id: 'swap', part: 'swap' },
  { id: 'swap-done', part: 'swap' },
  { id: 'borrow', part: 'borrow', needs: 'borrowing' },
  { id: 'borrow-done', part: 'borrow', needs: 'borrowing' },
  { id: 'give', part: 'give' },
  { id: 'give-done', part: 'give' },
  { id: 'meet', part: 'meet' },
  { id: 'question', part: 'question' },
  { id: 'end', part: 'question' },
] as const satisfies readonly Page[];

export type TourPageId = (typeof allPages)[number]['id'];

export type TourStep = {
  readonly id: TourPageId;
  readonly step: number;
  readonly of: number;
  readonly next: TourPageId | undefined;
};

/** The pages of this tour in order, each with its step number and the page after it. */
export function tourPages({ borrowing, prices }: TourOptions): TourStep[] {
  const pages = allPages.filter((page) => {
    const needs = 'needs' in page ? page.needs : undefined;
    return !needs || (needs === 'prices' ? prices !== null : borrowing);
  });
  const parts = [...new Set(pages.map(({ part }) => part))];
  return pages.map(({ id, part }, index) => ({
    id,
    step: parts.indexOf(part) + 1,
    of: parts.length,
    next: pages[index + 1]?.id,
  }));
}
