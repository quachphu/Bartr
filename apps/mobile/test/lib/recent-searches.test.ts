import { addRecent } from '@/lib/recent-searches';

test('the last search comes first, and each search is listed once', () => {
  expect(addRecent(['shoes', 'wool'], 'Wool ')).toEqual(['wool', 'shoes']);
});

test('only five searches stay on the phone', () => {
  expect(addRecent(['a', 'b', 'c', 'd', 'e'], 'new')).toEqual(['new', 'a', 'b', 'c', 'd']);
});

test('an empty search is not kept', () => {
  expect(addRecent(['wool'], '  ')).toEqual(['wool']);
});
