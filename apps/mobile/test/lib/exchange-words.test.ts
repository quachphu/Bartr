import type { Exchange, MyExchanges, Offer } from '@/lib/backend';
import { dealGroups } from '@/lib/deal-rows';
import {
  calendarLink,
  codeOfPicture,
  dayChoices,
  inSentence,
  leftWords,
  meetStep,
  parseTime,
  timeChoices,
  timerWords,
  untilTime,
  untilWords,
  whenWords,
} from '@/lib/exchange-words';

const now = new Date('2027-04-10T10:00:00');
const at = (text: string) => new Date(text).toISOString();
const card = {
  id: 'i',
  title: 'Camel coat',
  size: 'S',
  size_is_estimate: false,
  condition: 'Good',
  photo: 'p',
};
const person = {
  sign: '',
  arrived_at: null,
  late_minutes: null,
  missed: false,
  checked_at: null,
  photos_ok: false,
  photos_ok_at: null,
};
const exchange: Exchange = {
  ...{ id: 'e', number: 1001, kind: 'swap', state: 'open', is_owner: true },
  other: { preferred_name: 'Priya', username: 'priya.wears', exchanges: 2, rating: null },
  ...{ item_id: 'i', review: { mine: null, can_write: false } },
  ...{ gives: [{ ...card, id: 'mine', title: 'Blazer' }], receives: [card] },
  ...{
    created_at: at('2027-04-09T10:00:00'),
    meet_before: at('2027-04-16T10:00:00'),
    ended_at: null,
  },
  ...{
    plan: null,
    idea: null,
    changes_left: 2,
    may_leave_at: null,
    police_phone: null,
    campus: 'CSULB',
    me: person,
    them: person,
    payment: null,
    loan: null,
    end: null,
  },
};
const place = { id: 'l', name: 'Library entrance', note: '' };
const plan = { id: 'x', starts_at: at('2027-04-10T14:00:00'), note: '', is_mine: false, place };
const offer: Offer = {
  ...{ id: 'o', kind: 'swap', state: 'waiting', is_mine: false, other: exchange.other, item: card },
  ...{ gives: [card], message: '', meet_days: [], created_at: at('2027-04-10T09:00:00') },
  ...{ answer_by: at('2027-04-11T17:00:00'), exchange_id: null, price: null, loan: null },
};

test('a moment in the words of a person', () => {
  expect(whenWords(at('2027-04-10T14:00:00'), now)).toBe('today at 2:00 PM');
  expect(whenWords(at('2027-04-11T13:30:00'), now)).toBe('tomorrow at 1:30 PM');
  expect(whenWords(at('2027-04-12T14:00:00'), now)).toBe('on Monday, April 12, at 2:00 PM');
});

test('the last moment to answer, inside one sentence', () => {
  expect(untilWords(at('2027-04-11T13:30:00'), now)).toBe('before tomorrow at 1:30 PM');
  expect(untilWords(at('2027-04-12T14:00:00'), now)).toBe('before Monday, April 12, at 2:00 PM');
});

test('the time that is left', () => {
  expect(leftWords(at('2027-04-11T17:00:00'), now)).toBe('31 hours left');
  expect(leftWords(at('2027-04-10T11:00:00'), now)).toBe('1 hour left');
  expect(leftWords(at('2027-04-10T10:40:00'), now)).toBe('40 minutes left');
});

test('the days until the last one, without a day that is almost over', () => {
  const days = dayChoices(at('2027-04-13T10:00:00'), now);
  expect(days.map(({ label }) => label)).toEqual([
    'Today, April 10',
    'Tomorrow, April 11',
    'Monday, April 12',
    'Tuesday, April 13',
  ]);
  expect(dayChoices(at('2027-04-13T10:00:00'), new Date('2027-04-10T19:00:00'))[0]?.label).toBe(
    'Tomorrow, April 11',
  );
});

test('the end of a time begins a line', () => {
  expect(untilTime(at('2027-04-11T13:30:00'), now)).toBe('Until tomorrow at 1:30 PM');
  expect(untilTime(at('2027-04-15T13:30:00'), now)).toBe('Until Thursday, April 15, at 1:30 PM');
});

test('the pickup of a loan shows no day before the first one', () => {
  const days = dayChoices(at('2027-04-13T10:00:00'), now, '2027-04-12').map(({ day }) => day);
  expect(days).toEqual(['2027-04-12', '2027-04-13']);
});

test('times that are still possible, and who is free', () => {
  const choices = { my_times: ['tue_morning', 'tue_midday'], both_times: ['tue_midday'] };
  const times = timeChoices('2027-04-13', choices, at('2027-04-13T14:30:00'), now);
  expect(times.map(({ label, hint }) => `${label} ${hint}`)).toEqual([
    '9:00 AM You are available',
    '10:30 AM You are available',
    '12:00 PM Suits both students',
    '1:30 PM Suits both students',
  ]);
  expect(timeChoices('2027-04-10', choices, at('2027-04-13T14:30:00'), now)[0]?.label).toBe(
    '10:30 AM',
  );
});

test.each([
  ['4:15 PM', '2027-04-13T16:15:00'],
  ['4:15pm', '2027-04-13T16:15:00'],
  ['12 pm', '2027-04-13T12:00:00'],
  ['12:05 am', '2027-04-13T00:05:00'],
  ['16:15', '2027-04-13T16:15:00'],
  ['4:15', null],
  ['25:00', null],
  ['soon', null],
])('a typed time: %s', (text, moment) => {
  expect(parseTime(text, '2027-04-13')).toBe(moment === null ? null : at(moment));
});

test('the picture of a code belongs to one exchange', () => {
  expect(codeOfPicture('bartr:e:482913', 'e')).toBe('482913');
  expect(codeOfPicture('bartr:other:482913', 'e')).toBe('other');
  expect(codeOfPicture('https://example.com', 'e')).toBe('other');
});

test('at the meetup: photos, then the check, then the code', () => {
  const ready = { ...person, photos_ok: true };
  expect(meetStep(exchange)).toBe('photos');
  expect(meetStep({ ...exchange, me: ready })).toBe('photos');
  expect(meetStep({ ...exchange, me: ready, them: ready })).toBe('check');
  expect(meetStep({ ...exchange, me: { ...ready, checked_at: 'x' }, them: ready })).toBe('code');
  expect(meetStep({ ...exchange, kind: 'gift' })).toBe('check');
  expect(meetStep({ ...exchange, kind: 'gift', receives: [] })).toBe('code');
});

test('the list starts with what needs an answer', () => {
  const list: MyExchanges = {
    offers: [
      offer,
      { ...offer, id: 'g1', kind: 'gift', answer_by: null, gives: [] },
      { ...offer, id: 'g2', kind: 'gift', answer_by: null, gives: [] },
      { ...offer, id: 'sent', is_mine: true },
    ],
    exchanges: [
      exchange,
      { ...exchange, id: 'today', plan },
      { ...exchange, id: 'idea', idea: plan },
      { ...exchange, id: 'mine', idea: { ...plan, is_mine: true } },
      { ...exchange, id: 'later', plan: { ...plan, starts_at: at('2027-04-12T14:00:00') } },
      { ...exchange, id: 'done', state: 'done', ended_at: at('2027-03-28T14:00:00') },
    ],
  };
  const rows = dealGroups(list, now);
  const words = (group: keyof typeof rows) =>
    rows[group].map(({ title, text, place: to }) => `${title} | ${text} | ${to}`);
  expect(words('needsYou')).toEqual([
    'Swap offer from Priya | 31 hours left to answer | /offers/o',
    '2 students asked for “Camel coat” | Please choose who receives it | /my-items/offers?item=i',
    'Plan the meetup with Priya | Camel coat | /exchanges/e',
    'Meet Priya today at 2:00 PM | Library entrance | /exchanges/today',
    'Priya suggests a meetup | Today at 2:00 PM | /exchanges/meetup?id=idea',
  ]);
  expect(words('active')).toEqual([
    'Camel coat | Priya is deciding | /offers/sent',
    'Camel coat | Your plan is with Priya | /exchanges/mine',
    'Camel coat | Meet Priya on Monday, April 12, at 2:00 PM | /exchanges/later',
  ]);
  expect(words('finished')).toEqual(['Camel coat | Swapped on March 28 | /exchanges/done']);
});

test('the calendar entry has the place and the preferred name, and nothing else', () => {
  const link = new URL(calendarLink(plan, 'Priya'));
  expect(link.searchParams.get('text')).toBe('BARTR meetup with Priya');
  expect(link.searchParams.get('location')).toBe('Library entrance');
  expect(link.searchParams.get('dates')).toMatch(/^\d{8}T\d{6}Z\/\d{8}T\d{6}Z$/);
  expect(link.search).not.toMatch(/coat/i);
});

const price = { item_cents: 2500, fee_cents: 350, total_cents: 2850 };
const payment = { ...price, state: 'waiting', pay_until: at('2027-04-11T10:00:00'), is_mine: true };
const sale = { ...exchange, kind: 'sale', is_owner: false, gives: [], payment } as Exchange;

test('a sale says who must do what: answer, pay, wait, meet', () => {
  const rowsOf = (deals: Partial<MyExchanges>) =>
    dealGroups({ offers: [], exchanges: [], ...deals }, now);
  const asked = rowsOf({ offers: [{ ...offer, kind: 'sale', gives: [], price }] });
  expect(asked.needsYou).toMatchObject([
    {
      title: 'Priya would like to buy “Camel coat”',
      text: 'You receive $25.00',
      place: '/offers/o',
    },
  ]);
  expect(rowsOf({ exchanges: [sale] }).needsYou).toMatchObject([
    { title: 'Confirm your payment to Priya', text: 'Camel coat' },
  ]);
  const seller = { ...sale, is_owner: true, payment: { ...sale.payment!, is_mine: false } };
  expect(rowsOf({ exchanges: [seller] }).active).toMatchObject([
    { text: 'Priya confirms the payment' },
  ]);
  const taking = { ...sale, plan, payment: { ...sale.payment!, state: 'taking' } } as Exchange;
  expect(rowsOf({ exchanges: [taking] }).active).toMatchObject([
    { text: 'The payment is being completed' },
  ]);
  const held = { ...sale, payment: { ...sale.payment!, state: 'held' } } as Exchange;
  expect(rowsOf({ exchanges: [held] }).needsYou).toMatchObject([
    { title: 'Plan the meetup with Priya' },
  ]);
  const ended_at = at('2027-04-10T09:00:00');
  const done = { ...held, state: 'done', ended_at } as Exchange;
  expect(rowsOf({ exchanges: [done, { ...done, is_owner: true }] }).finished).toMatchObject([
    { text: 'Bought on April 10' },
    { text: 'Sold on April 10' },
  ]);
});

test('a moment inside a sentence has no capital and no "on"', () => {
  expect(inSentence(at('2027-04-11T18:00:00'), now)).toBe('tomorrow at 6:00 PM');
  expect(inSentence(at('2027-04-12T18:00:00'), now)).toBe('Monday, April 12, at 6:00 PM');
});

test('a full minute reads as 1:00', () => {
  expect([60, 59, 9].map(timerWords)).toEqual(['1:00', '0:59', '0:09']);
});
