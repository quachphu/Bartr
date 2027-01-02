import { isOlder } from '@/lib/app-version';

test.each([
  ['1.2.0', '1.2.0', false],
  ['1.2.0', '1.2.1', true],
  ['1.9.0', '1.10.0', true],
  ['2.0.0', '1.10.9', false],
  ['1.2', '1.2.0', false],
  // A build without a version must never lock a student out.
  ['', '1.0.0', false],
])('is %s older than %s: %s', (mine, oldest, result) => {
  expect(isOlder(mine, oldest)).toBe(result);
});
