import type { Exchange, MyExchanges, Offer, Plan, PlanChoices } from './backend';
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

/** "before tomorrow at 1:30 PM": the last moment for something, inside a sentence. */
export const untilWords = (moment: string, now = new Date()) =>
  `before ${whenWords(moment, now).replace(/^on /, '')}`;

const many = (count: number, word: string) => `${String(count)} ${word}${count === 1 ? '' : 's'}`;

export function leftWords(moment: string, now = new Date()): string {
  const left = Math.max(0, new Date(moment).getTime() - now.getTime());
  return left < hour
    ? `${many(Math.ceil(left / minute), 'minute')} left`
    : `${many(Math.floor(left / hour), 'hour')} left`;
}

const lastTimeOfDay = 18;
const dayKeys = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

/** Every day from today to the last one. */
export function dayChoices(meetBefore: string, now = new Date()) {
  const last = new Date(meetBefore);
  const days: { day: string; weekday: string; label: string }[] = [];
  for (let index = now.getHours() < lastTimeOfDay ? 0 : 1; index < 32; index += 1) {
    const date = addDays(now, index);
    if (date > last) break;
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

export type MeetStep = 'photos' | 'check' | 'code';
/** The next page at the meetup. In a swap both items are photographed first. */
export function meetStep({ kind, me, them, receives }: Exchange): MeetStep {
  if (kind === 'swap' && !(me.photos_ok && them?.photos_ok)) return 'photos';
  return receives.length > 0 && !me.checked_at ? 'check' : 'code';
}

export type DealRow = {
  key: string;
  title: string;
  text: string;
  photo: string | null;
  place: string;
};
type Groups = { needsYou: DealRow[]; active: DealRow[]; finished: DealRow[] };

const isToday = (moment: string, now: Date) => dayOf(new Date(moment)) === dayOf(now);
export const capital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);
/** What the exchange is about: the item that this student receives, or else gives. */
export const mainItem = ({ receives, gives }: Exchange) => receives[0] ?? gives[0];

/** A sale whose buyer still has to confirm the payment. Everything else waits for it. */
export const needsPayment = ({ state, payment }: Exchange) =>
  state === 'open' && (payment?.state === 'waiting' || payment?.state === 'ended');

/** What the item costs the one and brings the other, or "Free". */
export const dealWords = ({ payment }: Exchange) =>
  !payment
    ? 'Free'
    : payment.is_mine
      ? `You pay ${showMoney(payment.total_cents)}`
      : `You receive ${showMoney(payment.item_cents)}`;

/** The three parts of the Exchanges tab. */
export function dealGroups({ offers, exchanges }: MyExchanges, now = new Date()): Groups {
  const groups: Groups = { needsYou: [], active: [], finished: [] };
  const requests = new Map<string, Offer[]>();
  for (const offer of offers) {
    const { id, item, other, is_mine, kind, answer_by, price } = offer;
    const row = { key: id, photo: item.photo, place: `/offers/${id}` };
    if (is_mine) {
      const text = `${other.preferred_name} is deciding`;
      groups.active.push({ ...row, title: item.title, text });
    } else if (price) {
      const title = `${other.preferred_name} would like to buy “${item.title}”`;
      groups.needsYou.push({ ...row, title, text: `You receive ${showMoney(price.item_cents)}` });
    } else if (kind === 'swap') {
      const title = `Swap offer from ${other.preferred_name}`;
      const text = answer_by ? `${leftWords(answer_by, now)} to answer` : 'Your answer is needed';
      groups.needsYou.push({ ...row, title, text });
    } else {
      requests.set(item.id, [...(requests.get(item.id) ?? []), offer]);
    }
  }
  for (const [id, asked] of requests) {
    const [{ item, other } = offers[0]!] = asked;
    const who = asked.length === 1 ? other.preferred_name : `${String(asked.length)} students`;
    groups.needsYou.push({
      key: id,
      title: `${who} asked for “${item.title}”`,
      text: 'Please choose who receives it',
      photo: item.photo,
      place: `/my-items/offers?item=${id}`,
    });
  }
  for (const exchange of exchanges) addExchange(groups, exchange, now);
  return groups;
}

function addExchange(groups: Groups, exchange: Exchange, now: Date): void {
  const { id, state, plan, idea, other, payment } = exchange;
  const name = other.preferred_name;
  const item = mainItem(exchange);
  const row = { key: id, photo: item?.photo ?? null, place: `/exchanges/${id}` };
  const title = item?.title ?? 'Exchange';
  if (state !== 'open') {
    groups.finished.push({ ...row, title, text: endWords(exchange) });
  } else if (payment?.state === 'taking') {
    groups.active.push({ ...row, title, text: 'The payment is being completed' });
  } else if (needsPayment(exchange)) {
    if (payment?.is_mine) {
      groups.needsYou.push({ ...row, title: `Confirm your payment to ${name}`, text: title });
    } else {
      groups.active.push({ ...row, title, text: `${name} confirms the payment` });
    }
  } else if (idea && !idea.is_mine) {
    groups.needsYou.push({
      ...row,
      title: `${name} suggests a meetup`,
      text: capital(whenWords(idea.starts_at, now)),
      place: `/exchanges/meetup?id=${id}`,
    });
  } else if (plan) {
    const when = `Meet ${name} ${whenWords(plan.starts_at, now)}`;
    if (isToday(plan.starts_at, now) || new Date(plan.starts_at) < now) {
      groups.needsYou.push({ ...row, title: when, text: plan.place.name });
    } else {
      groups.active.push({ ...row, title, text: when });
    }
  } else if (idea) {
    groups.active.push({ ...row, title, text: `Your plan is with ${name}` });
  } else {
    groups.needsYou.push({ ...row, title: `Plan the meetup with ${name}`, text: title });
  }
}

/** One line about an exchange that is over. */
export function endWords(exchange: Exchange): string {
  const { state, kind, is_owner, receives, ended_at, created_at } = exchange;
  const day = dayWords(ended_at ?? created_at);
  if (state === 'cancelled') return `Ended on ${day}`;
  if (kind === 'swap') return `Swapped on ${day}`;
  if (kind === 'sale') return is_owner ? `Sold on ${day}` : `Bought on ${day}`;
  return receives.length > 0 ? `Received on ${day}` : `Given away on ${day}`;
}

const calendarTime = (moment: number) =>
  new Date(moment).toISOString().replace(/[-:]|\.\d{3}/g, '');
const entryOf = (plan: Plan, name: string) => {
  const start = new Date(plan.starts_at).getTime();
  return {
    title: `BARTR meetup with ${name}`,
    place: plan.place.name,
    start: calendarTime(start),
    end: calendarTime(start + 15 * minute),
  };
};

/** A new entry in Google Calendar. The student saves it there. */
export function calendarLink(plan: Plan, name: string): string {
  const { title, place, start, end } = entryOf(plan, name);
  const words = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    location: place,
    dates: `${start}/${end}`,
  });
  return `https://calendar.google.com/calendar/render?${words.toString()}`;
}

/** The same entry as a file, for the calendar of an iPhone. */
export function calendarFile(plan: Plan, name: string): string {
  const { title, place, start, end } = entryOf(plan, name);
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
