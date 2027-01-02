/** Days of the calendar, such as "2027-04-16". They have no clock, so no time zone can move them. */
const two = (part: number) => String(part).padStart(2, '0');

/** The day in the time of this phone. */
export const dayOf = (date: Date) =>
  `${String(date.getFullYear())}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
export const dateOf = (day: string) => {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
  return new Date(year, month - 1, date);
};
const addDays = (day: string, days: number) => {
  const date = dateOf(day);
  return dayOf(new Date(date.getFullYear(), date.getMonth(), date.getDate() + days));
};

/** The same number of days, from another first day. */
export const rangeFrom = (first: string, count: number): Range => ({
  first,
  last: addDays(first, count - 1),
});
/** Every day from the first to the last one. */
export function daysOf(first: string, last: string): string[] {
  const days: string[] = [];
  for (let day = first; day <= last; day = addDays(day, 1)) days.push(day);
  return days;
}

/** "2027-04" */
export const monthOf = (day: string) => day.slice(0, 7);
export const addMonths = (month: string, count: number) => {
  const date = dateOf(`${month}-01`);
  return monthOf(dayOf(new Date(date.getFullYear(), date.getMonth() + count, 1)));
};
export const monthWords = (month: string) =>
  dateOf(`${month}-01`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

/** The rows of a calendar. Empty places are before the first day and after the last one. */
export function weeksOf(month: string): (string | null)[][] {
  const first = `${month}-01`;
  const days: (string | null)[] = [
    ...Array<null>(dateOf(first).getDay()).fill(null),
    ...daysOf(first, addDays(`${addMonths(month, 1)}-01`, -1)),
  ];
  while (days.length % 7 > 0) days.push(null);
  return Array.from({ length: days.length / 7 }, (_, week) => days.slice(week * 7, week * 7 + 7));
}

/** "6:00 PM" */
export const hourWords = (hour: number) =>
  `${String(((hour + 11) % 12) + 1)}:00 ${hour < 12 ? 'AM' : 'PM'}`;

/** "Friday, April 16" */
export const longDayWords = (day: string) =>
  dateOf(day).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
/** "April 16" */
export const shortDayWords = (day: string) =>
  dateOf(day).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
/** "April 16 to 18" */
export function rangeWords(first: string, last: string): string {
  if (first === last) return shortDayWords(first);
  const end =
    monthOf(first) === monthOf(last) ? String(Number(last.slice(8))) : shortDayWords(last);
  return `${shortDayWords(first)} to ${end}`;
}

export type Range = { readonly first: string; readonly last: string };
/** The first tap is the first day, and the second tap the last one. Everything else begins again. */
export function nextRange(
  day: string,
  range: Range | undefined,
  { most, taken }: { most: number; taken: readonly string[] },
): Range {
  const again = { first: day, last: day };
  if (!range || range.first !== range.last || day <= range.first) return again;
  const days = daysOf(range.first, day);
  return days.length > most || days.some((one) => taken.includes(one))
    ? again
    : { first: range.first, last: day };
}
