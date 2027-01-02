import { feeOf, feeWords, showMoney } from '@/lib/money';

test('the fee is a part of the price plus a fixed amount, in whole cents', () => {
  const rule = { percent_hundredths: 1000, fixed_cents: 100 };

  expect(feeOf(2500, rule)).toBe(350);
  expect(feeOf(1005, rule)).toBe(201);
  expect(feeOf(0, rule)).toBe(100);
});

test('money always shows two digits after the point', () => {
  expect(showMoney(350)).toBe('$3.50');
  expect(showMoney(120005)).toBe('$1,200.05');
});

test('the rule of the fee in words', () => {
  expect(feeWords({ percent_hundredths: 1000, fixed_cents: 100 })).toBe('10% and $1.00');
  expect(feeWords({ percent_hundredths: 250, fixed_cents: 0 })).toBe('2.5%');
  expect(feeWords({ percent_hundredths: 0, fixed_cents: 99 })).toBe('$0.99');
});
