import type { Exchange, Plan, PlanChoices } from './backend';
import { dayWords } from './item-words';
import { showMoney } from './money';

const minute = 60_000;
const hour = 60 * minute;
const two = (part: number) => String(part).padStart(2, '0');

/** The day in the time of this phone, such as "2027-04-13". */
const dayOf = (date: Date) =>
  `${String(date.getFullYear())}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
const addDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

export const clockWords = (moment: string) =>
  new Date(moment)
    .toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    // Some phones put a narrow space there.
    .replace(/\s/g, ' ');

/** "Monday, April 12" */
export const dayAndMonth = (moment: string) => longDay(new Date(moment));
/** "Monday" */
export const weekdayOf = (moment: string) =>
  new Date(moment).toLocaleDateString('en-US', { weekday: 'long' });

const longDay = (date: Date) =>
  date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

/** "today at 2:00 PM", "tomorrow at …" or "on Monday, April 12, at …". */
export function whenWords(moment: string, now = new Date()): string {
  const day = dayOf(new Date(moment));
  const time = clockWords(moment);
  if (day === dayOf(now)) return `today at ${time}`;
  if (day === dayOf(addDays(now, 1))) return `tomorrow at ${time}`;
  return `on ${longDay(new Date(moment))}, at ${time}`;
}

/** "Today", "Tomorrow" or "In 2 days". */
export function inDaysWords(moment: string, now = new Date()): string {
  const start = (date: Date) => addDays(date, 0).getTime();
  const days = Math.round((start(new Date(moment)) - start(now)) / (24 * hour));
  return days <= 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${String(days)} days`;
}

/** "Today at 10:24 AM", at the start of a line. */
export const momentWords = (moment: string, now = new Date()) => {
  const words = whenWords(moment, now);
  return words.startsWith('on ') ? words.slice(3) : capital(words);
};

/** "tomorrow at 1:30 PM" or "Monday, April 12, at 1:30 PM", inside a sentence. */
export const inSentence = (moment: string, now = new Date()) =>
  whenWords(moment, now).replace(/^on /, '');

/** "before tomorrow at 1:30 PM": the last moment for something, inside a sentence. */
export const untilWords = (moment: string, now = new Date()) => `before ${inSentence(moment, now)}`;

/** "Until tomorrow at 1:30 PM", at the start of a line. */
export const untilTime = (moment: string, now = new Date()) =>
  capital(untilWords(moment, now).replace(/^before /, 'until '));

/** "1:00" or "0:09", for a code that changes soon. */
export const timerWords = (seconds: number) =>
  `${String(Math.floor(seconds / 60))}:${two(seconds % 60)}`;

export const many = (count: number, word: string) =>
  `${String(count)} ${word}${count === 1 ? '' : 's'}`;

export function leftWords(moment: string, now = new Date()): string {
  const left = Math.max(0, new Date(moment).getTime() - now.getTime());
  return left < hour
    ? `${many(Math.ceil(left / minute), 'minute')} left`
    : `${many(Math.floor(left / hour), 'hour')} left`;
}

const lastTimeOfDay = 18;
const dayKeys = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

/** Every day from today to the last one. The pickup of a loan begins with its first day. */
export function dayChoices(meetBefore: string, now = new Date(), firstDay = '') {
  const last = new Date(meetBefore);
  const days: { day: string; weekday: string; label: string }[] = [];
  for (let index = now.getHours() < lastTimeOfDay ? 0 : 1; index < 64; index += 1) {
    const date = addDays(now, index);
    if (date > last) break;
    if (dayOf(date) < firstDay) continue;
    const name = index === 0 ? 'Today' : index === 1 ? 'Tomorrow' : undefined;
    days.push({
      day: dayOf(date),
      weekday: dayKeys[date.getDay()] ?? '',
      label: name
        ? `${name}, ${date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`
        : longDay(date),
    });
  }
  return days;
}

/** The same three parts of a day as in the preferences. */
const times = [
  ['9:00', 'morning'],
  ['10:30', 'morning'],
  ['12:00', 'midday'],
  ['13:30', 'midday'],
  ['15:00', 'afternoon'],
  ['16:30', 'afternoon'],
  ['18:00', 'evening'],
] as const;

type Times = Pick<PlanChoices, 'my_times' | 'both_times'>;
export function timeChoices(
  day: string,
  { my_times, both_times }: Times,
  meetBefore: string,
  now = new Date(),
) {
  return times.flatMap(([time, part]) => {
    const at = atTime(day, time);
    if (at <= now || at > new Date(meetBefore)) return [];
    const slot = `${dayKeys[at.getDay()] ?? ''}_${part}`;
    const hint = both_times.includes(slot)
      ? 'Suits both students'
      : my_times.includes(slot)
        ? 'You are available'
        : '';
    return [{ at: at.toISOString(), label: clockWords(at.toISOString()), hint }];
  });
}

function atTime(day: string, time: string): Date {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return new Date(year, month - 1, date, hours, minutes);
}

/** "4:15 PM", "4pm" or "16:15". Null when it could mean two things. */
export function parseTime(text: string, day: string): string | null {
  const parts = /^\s*(\d{1,2})(?::(\d{2}))?\s*([ap])?\.?\s?m?\.?\s*$/i.exec(text);
  if (!parts) return null;
  const [, hourText = '', minutes = '00', half] = parts;
  let hours = Number(hourText);
  if (Number(minutes) > 59) return null;
  if (half) {
    if (hours < 1 || hours > 12) return null;
    hours = (hours % 12) + (half.toLowerCase() === 'p' ? 12 : 0);
  } else if (hours < 13 || hours > 23) {
    return null;
  }
  return atTime(day, `${String(hours)}:${minutes}`).toISOString();
}

/** From one hour before, the page of an exchange shows what to do at the meetup. */
export const isMeetupTime = (startsAt: string, now = new Date()) =>
  new Date(startsAt).getTime() - now.getTime() <= hour;

/** What the other phone shows as a picture. */
export const pictureOfCode = (exchange: string, code: string) => `bartr:${exchange}:${code}`;
/** The six numbers, or "other" for the code of another exchange or something else. */
export function codeOfPicture(text: string, exchange: string): string {
  const [name, owner, code] = text.split(':');
  return name === 'bartr' && owner === exchange && code ? code : 'other';
}

/** The bank holds the value of the item, and also the rental price with the service fee. */
export const isHeld = ({ loan, payment }: Exchange) =>
  loan?.hold?.state === 'held' && payment?.state === 'held';

export type MeetStep = 'photos' | 'check' | 'pay' | 'code';
/**
 * The next page at the meetup. In a swap and a loan, the items are photographed first. `hasPhotos` is only for the
 * return of a loan: the photos show how the item came back.
 */
export function meetStep(exchange: Exchange, hasPhotos = false): MeetStep {
  const { kind, me, them, receives, loan } = exchange;
  if (loan?.picked_up_at) return hasPhotos ? 'code' : 'photos';
  if (kind !== 'gift' && kind !== 'sale' && !(me.photos_ok && them?.photos_ok)) return 'photos';
  if (receives.length > 0 && !me.checked_at) return 'check';
  return loan && receives.length > 0 && !isHeld(exchange) ? 'pay' : 'code';
}

export const isToday = (moment: string, now: Date) => dayOf(new Date(moment)) === dayOf(now);
export const capital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);
/** What the exchange is about: the item that this student receives, or else gives. */
export const mainItem = ({ receives, gives }: Exchange) => receives[0] ?? gives[0];

/** A sale whose buyer still has to confirm the payment. Everything else waits for it. A loan is paid later, at the pickup. */
export const needsPayment = ({ state, kind, payment }: Exchange) =>
  state === 'open' &&
  kind !== 'loan' &&
  (payment?.state === 'waiting' || payment?.state === 'ended');

/** What the item costs the one and brings the other, or "Free". */
export function dealWords({ payment, loan, is_owner }: Exchange): string {
  if (loan && !is_owner) return `You pay ${showMoney(loan.total_cents)} at the pickup`;
  if (loan?.rental_cents === 0) return 'You ask for no rental price';
  if (loan) return `You receive ${showMoney(loan.rental_cents)}`;
  if (!payment) return 'Free';
  return payment.is_mine
    ? `You pay ${showMoney(payment.total_cents)}`
    : `You receive ${showMoney(payment.item_cents)}`;
}

/** One line about an exchange that is over. */
export function endWords(exchange: Exchange): string {
  const { state, kind, is_owner, receives, ended_at, created_at } = exchange;
  const day = dayWords(ended_at ?? created_at);
  if (state === 'cancelled') return `Ended on ${day}`;
  if (kind === 'loan') return is_owner ? `Lent until ${day}` : `Returned on ${day}`;
  if (kind === 'swap') return `Swapped on ${day}`;
  if (kind === 'sale') return is_owner ? `Sold on ${day}` : `Bought on ${day}`;
  return receives.length > 0 ? `Received on ${day}` : `Given away on ${day}`;
}

const meetupTitle = (name: string) => `BARTR meetup with ${name}`;
const calendarTime = (moment: number) =>
  new Date(moment).toISOString().replace(/[-:]|\.\d{3}/g, '');
const entryOf = (plan: Plan, title: string) => {
  const start = new Date(plan.starts_at).getTime();
  return {
    title,
    place: plan.place.name,
    start: calendarTime(start),
    end: calendarTime(start + 15 * minute),
  };
};

/** A new entry in Google Calendar. The student saves it there. */
export function calendarLink(plan: Plan, name: string, title = meetupTitle(name)): string {
  const { place, start, end } = entryOf(plan, title);
  const words = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    location: place,
    dates: `${start}/${end}`,
  });
  return `https://calendar.google.com/calendar/render?${words.toString()}`;
}

/** The same entry as a file, for the calendar of an iPhone. */
export function calendarFile(plan: Plan, name: string, title = meetupTitle(name)): string {
  const { place, start, end } = entryOf(plan, title);
  const safe = (words: string) => words.replace(/[\\;,]/g, '\\$&').replace(/\s+/g, ' ');
  return [
    ...['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//BARTR//Meetup//EN', 'BEGIN:VEVENT'],
    ...[`UID:${plan.id}@bartr`, `DTSTAMP:${start}`, `DTSTART:${start}`, `DTEND:${end}`],
    ...[`SUMMARY:${safe(title)}`, `LOCATION:${safe(place)}`, 'END:VEVENT', 'END:VCALENDAR', ''],
  ].join('\r\n');
}

/** What a friend receives. Never the item or the username. */
export const friendWords = (plan: Plan, name: string, now = new Date()) =>
  `I have a BARTR meetup with ${name} ${whenWords(plan.starts_at, now)}. Place: ${plan.place.name}. I will write to you afterwards.`;
