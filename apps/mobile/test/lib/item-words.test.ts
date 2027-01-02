import {
  detailRows,
  loanPrice,
  priceWords,
  sizeNotSure,
  sizeWithLabel,
  sizeWords,
  usualSize,
} from '@/lib/item-words';

test('an estimated size always says so', () => {
  expect(sizeWords({ size: 'M', size_is_estimate: false })).toBe('Size M');
  expect(sizeWords({ size: 'M', size_is_estimate: true })).toBe('About M');
});

test('a size from another country gets a suggestion only when it is clear', () => {
  expect(usualSize('Europe', '48')).toBe('M');
  expect(usualSize('Europe', ' 36 ')).toBe('S');
  expect(usualSize('United Kingdom', '12')).toBe('M');
  expect(usualSize('Asia', 'l')).toBe('M');
  // 44 is a large size for women and a very small one for men.
  expect(usualSize('Europe', '44')).toBeUndefined();
  expect(usualSize('Not sure', '48')).toBeUndefined();
  expect(usualSize('Europe', 'abc')).toBeUndefined();
});

test('the page of an item names every detail and hides empty ones', () => {
  const item = {
    size: 'M',
    size_is_estimate: true,
    measurements: { width: 20, length: 28 },
    condition: 'Good',
    color: 'Blue',
    material: null,
    brand: null,
  };
  expect(detailRows(item)).toEqual([
    ['Size', 'About M, estimated by the owner'],
    ['Measurements', 'Width 20 in, length 28 in'],
    ['Condition', 'Good'],
    ['Color', 'Blue'],
  ]);
});

test('a loan always shows the whole price for the borrower, also when the lender asks for nothing', () => {
  const price = { item_cents: 400, fee_cents: 300, total_cents: 700 };
  expect(priceWords({ ways: ['borrow'], price })).toBe('$7.00 to borrow');
  expect(priceWords({ ways: ['sell'], price })).toBe('$7.00');
  expect(loanPrice(700, 72)).toBe('$7.00 for up to 72 hours');
});

test('a size that nobody knows points to the measurements', () => {
  expect(sizeWords({ size: sizeNotSure, size_is_estimate: true })).toBe('See measurements');
});

test('a foreign label stays beside the usual size, and fits into the 12 signs of the backend', () => {
  expect(sizeWithLabel('M', 'Europe', ' 48 ')).toBe('M/EU 48');
  expect(sizeWords({ size: 'M/EU 48', size_is_estimate: false })).toBe('Size M / EU 48');
  expect(sizeWithLabel('XL', 'Asia', 'XXXL').length).toBeLessThanOrEqual(12);
  expect(sizeWithLabel('M', 'Not sure', '48')).toBe('M');
});

test('a price is always the total, never the part without the fee', () => {
  const price = { item_cents: 2500, fee_cents: 350, total_cents: 2850 };
  expect(priceWords({ ways: ['sell'], price })).toBe('$28.50');
  expect(priceWords({ ways: ['gift'], price: null })).toBe('Free');
  expect(priceWords({ ways: ['swap'], price: null })).toBe('Swap only');
});
