import { agoWords } from '@/lib/notice-words';

const now = new Date('2027-04-10T12:00:00').getTime();
test.each([
  ['2027-04-10T11:59:40', 'Now'],
  ['2027-04-10T11:51:00', '9 min'],
  ['2027-04-10T09:00:00', '3 h'],
  ['2027-04-08T09:00:00', 'Apr 8'],
])('%s is %s', (moment, words) => {
  expect(agoWords(moment, now)).toBe(words);
});
