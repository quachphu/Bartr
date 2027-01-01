import type { PriceRule } from './backend';

/** Only for the examples in the tour. The price of a real item always comes from the backend. */
export const feeOf = (cents: number, rule: PriceRule) =>
  Math.round((cents * rule.percent_hundredths) / 10_000) + rule.fixed_cents;

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export const showMoney = (cents: number) => dollars.format(cents / 100);
