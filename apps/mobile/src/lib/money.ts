import { showMoney } from '@bartr/content';

import type { PriceRule } from './backend';

export { showMoney };

/** For the tour, and while a seller types a price. The price of a published item comes from the backend. */
export const feeOf = (cents: number, rule: PriceRule) =>
  Math.round((cents * rule.percent_hundredths) / 10_000) + rule.fixed_cents;

/** "10% and $1.00" */
export function feeWords({ percent_hundredths: part, fixed_cents: fixed }: PriceRule): string {
  const words = [part > 0 && `${String(part / 100)}%`, fixed > 0 && showMoney(fixed)];
  return words.filter(Boolean).join(' and ');
}
