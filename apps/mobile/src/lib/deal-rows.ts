import type { Exchange, MyExchanges, Offer } from './backend';
import { rangeWords } from './days';
import {
  capital,
  endWords,
  isToday,
  leftWords,
  mainItem,
  needsPayment,
  whenWords,
} from './exchange-words';
import { loanLines } from './loan-words';
import { showMoney } from './money';

export type DealRow = {
  key: string;
  title: string;
  text: string;
  photo: string | null;
  place: string;
};
type Groups = { needsYou: DealRow[]; active: DealRow[]; finished: DealRow[] };

/** The three parts of the Exchanges tab. */
export function dealGroups({ offers, exchanges }: MyExchanges, now = new Date()): Groups {
  const groups: Groups = { needsYou: [], active: [], finished: [] };
  const requests = new Map<string, Offer[]>();
  for (const offer of offers) {
    const { id, item, other, is_mine, kind, answer_by, price, loan } = offer;
    const row = { key: id, photo: item.photo, place: `/offers/${id}` };
    if (is_mine && loan?.idea) {
      const title = `${other.preferred_name} suggests other days`;
      const text = rangeWords(loan.idea.first_day, loan.idea.last_day);
      groups.needsYou.push({ ...row, title, text });
    } else if (is_mine) {
      const text = `${other.preferred_name} is deciding`;
      groups.active.push({ ...row, title: item.title, text });
    } else if (loan) {
      const title = `${other.preferred_name} would like to borrow “${item.title}”`;
      const text = rangeWords(loan.first_day, loan.last_day);
      groups.needsYou.push({ ...row, title, text });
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
  const { id, state, plan, idea, other, payment, loan } = exchange;
  const name = other.preferred_name;
  const item = mainItem(exchange);
  const row = { key: id, photo: item?.photo ?? null, place: `/exchanges/${id}` };
  const title = item?.title ?? 'Exchange';
  const about = loanLines(exchange, now);
  for (const { needsYou, ...words } of about.lines) {
    groups[needsYou ? 'needsYou' : 'active'].push({ ...row, key: id + words.title, ...words });
  }
  if (about.isAll) return;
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
    groups.needsYou.push({
      ...row,
      title: `Plan the ${loan ? 'pickup' : 'meetup'} with ${name}`,
      text: title,
    });
  }
}
