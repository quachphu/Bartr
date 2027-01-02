import type { Notice, NoticeKind } from '@/lib/backend';
import { agoWords, noticeWords } from '@/lib/notice-words';

const now = new Date('2027-04-10T12:00:00').getTime();
test.each([
  ['2027-04-10T11:59:40', 'Now'],
  ['2027-04-10T11:51:00', '9 min'],
  ['2027-04-10T09:00:00', '3 h'],
  ['2027-04-08T09:00:00', 'Apr 8'],
])('%s is %s', (moment, words) => {
  expect(agoWords(moment, now)).toBe(words);
});

test.each<[NoticeKind, string, string]>([
  ['loan_request', 'Leila would like to borrow your item', '/offers/o'],
  ['loan_days', 'Leila suggests other days', '/offers/o'],
  ['loan_overdue', 'A borrowed item is overdue', '/exchanges/e'],
  ['new_hold', 'Please confirm a new card hold', '/exchanges/pay?id=e'],
  ['amount_open', 'One amount is still open', '/exchanges/e'],
  ['loan_decided', 'There is a decision about your loan', '/exchanges/e'],
])('the alert %s says what happened and opens the right page', (kind, title, place) => {
  const about = { exchange_id: 'e', offer_id: 'o', item_id: 'i' };
  const notice = { id: 'n', kind, about, title: 'Green dress', name: 'Leila' } as unknown as Notice;
  expect(noticeWords(notice)).toMatchObject({ title, place });
});
