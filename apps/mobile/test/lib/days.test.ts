import {
  daysOf,
  longDayWords,
  monthWords,
  nextRange,
  rangeFrom,
  rangeWords,
  weeksOf,
  hourWords,
} from '@/lib/days';

test('a month in weeks that begin on Sunday', () => {
  const weeks = weeksOf('2027-04');
  expect(weeks[0]).toEqual([null, null, null, null, '2027-04-01', '2027-04-02', '2027-04-03']);
  expect(weeks.at(-1)).toEqual([
    '2027-04-25',
    '2027-04-26',
    '2027-04-27',
    '2027-04-28',
    '2027-04-29',
    '2027-04-30',
    null,
  ]);
  expect(monthWords('2027-04')).toBe('April 2027');
});

test('days as a person says them', () => {
  expect(longDayWords('2027-04-16')).toBe('Friday, April 16');
  expect(rangeWords('2027-04-16', '2027-04-16')).toBe('April 16');
  expect(rangeWords('2027-04-16', '2027-04-18')).toBe('April 16 to 18');
  expect(rangeWords('2027-04-30', '2027-05-02')).toBe('April 30 to May 2');
  expect(rangeFrom('2027-04-30', 3)).toEqual({ first: '2027-04-30', last: '2027-05-02' });
  expect([0, 9, 12, 18].map(hourWords)).toEqual(['12:00 AM', '9:00 AM', '12:00 PM', '6:00 PM']);
  // The clock changes on this weekend. No day is lost or doubled.
  expect(daysOf('2027-03-13', '2027-03-15')).toEqual(['2027-03-13', '2027-03-14', '2027-03-15']);
});

test('the first tap is the pickup, the second one the return', () => {
  const taken = ['2027-04-20'];
  const choose = (day: string, before?: { first: string; last: string }) =>
    nextRange(day, before, { most: 3, taken });
  const one = { first: '2027-04-16', last: '2027-04-16' };
  expect(choose('2027-04-16')).toEqual(one);
  expect(choose('2027-04-18', one)).toEqual({ first: '2027-04-16', last: '2027-04-18' });
  // Too long, before the pickup, over a taken day, or after a whole answer: the choice begins again.
  expect(choose('2027-04-19', one)).toEqual({ first: '2027-04-19', last: '2027-04-19' });
  expect(choose('2027-04-15', one)).toEqual({ first: '2027-04-15', last: '2027-04-15' });
  expect(choose('2027-04-21', { first: '2027-04-19', last: '2027-04-19' })).toEqual({
    first: '2027-04-21',
    last: '2027-04-21',
  });
  expect(choose('2027-04-17', { first: '2027-04-16', last: '2027-04-18' })).toEqual({
    first: '2027-04-17',
    last: '2027-04-17',
  });
});
