import type { Exchange, Loan } from './backend';
import { inDaysWords, leftWords, mainItem, many, momentWords, untilTime } from './exchange-words';
import { showMoney } from './money';

const hour = 3_600_000;

/** "2 days left", and on the last day "4 hours left". */
export function daysLeft(moment: string, now = new Date()): string {
  const left = new Date(moment).getTime() - now.getTime();
  return left < 24 * hour
    ? leftWords(moment, now)
    : `${many(Math.floor(left / (24 * hour)), 'day')} left`;
}
/** "Return in 2 days" */
export const backIn = (moment: string, now = new Date()) =>
  `Return ${inDaysWords(moment, now).toLowerCase()}`;
/** "4 hours overdue" */
export function overdueWords(moment: string, now = new Date()): string {
  const late = Math.max(0, now.getTime() - new Date(moment).getTime());
  return late < hour
    ? `${many(Math.max(1, Math.floor(late / 60_000)), 'minute')} overdue`
    : `${many(Math.floor(late / hour), 'hour')} overdue`;
}

/** Right after the pickup, the page says first that it worked. */
export const isNewLoan = ({ picked_up_at: start }: Loan, now = new Date()) =>
  start !== null && now.getTime() - new Date(start).getTime() < hour;

export type LoanStep =
  'planned' | 'running' | 'missing' | 'returned' | 'reported' | 'decided' | 'complete';
/** Which page a loan shows. The backend decides the state, and this only names the page. */
export function loanStep({ state, decision }: Loan): LoanStep {
  if (decision) return 'decided';
  if (state === 'borrowed') return 'running';
  return state === 'cancelled' ? 'planned' : state;
}

/** When the next meetup is possible. The backend checks it again. */
export function meetWindow(
  { meet_before, loan }: Exchange,
  now = new Date(),
): { firstDay?: string; before: string } {
  if (!loan) return { before: meet_before };
  if (!loan.picked_up_at) return { firstDay: loan.first_day, before: meet_before };
  const isOver = loan.lender_was_absent || new Date(loan.return_by) <= now;
  return {
    before: isOver ? new Date(now.getTime() + 72 * hour).toISOString() : loan.return_by,
  };
}

type Line = { needsYou: boolean; title: string; text: string; place?: string };
/** What a loan says in the list of exchanges. `isAll`: the usual words about a meetup or the end are not needed. */
export function loanLines(exchange: Exchange, now: Date): { lines: Line[]; isAll: boolean } {
  const { id, loan, is_owner, state, plan, idea } = exchange;
  const lines: Line[] = [];
  if (!loan) return { lines, isAll: false };
  const text = mainItem(exchange)?.title ?? 'Loan';
  const place = `/exchanges/pay?id=${id}`;
  if (!is_owner && loan.charge?.state === 'open') {
    const title = `Please pay ${showMoney(loan.charge.cents)}`;
    lines.push({ needsYou: true, title, text, place });
  }
  if (!is_owner && loan.picked_up_at && loan.hold?.asks_new) {
    lines.push({ needsYou: true, title: 'Please confirm a new card hold', text, place });
  }
  const isOut = state === 'open' && loan.picked_up_at !== null;
  // A meetup for the return shows like every other meetup.
  const hasMeetup = (plan ?? idea) !== null && !loan.case && !loan.is_overdue;
  if (isOut && !hasMeetup) lines.push(runningLine(exchange, loan, now));
  return { lines, isAll: isOut && !hasMeetup };
}

function runningLine(exchange: Exchange, loan: Loan, now: Date): Line {
  const { is_owner, other } = exchange;
  const title = mainItem(exchange)?.title ?? 'Loan';
  const name = other.preferred_name;
  const needed = (words: { title: string; text: string }) => ({ needsYou: true, ...words });
  const calm = (text: string) => ({ needsYou: false, title, text });
  if (loan.case?.can_answer) {
    return loan.state === 'missing'
      ? needed({ title: `Please return “${title}”`, text: 'Our team waits for your answer' })
      : needed({ title: `Please answer the report of ${name}`, text: title });
  }
  if (loan.case) return calm('Our team looks at the report');
  if (loan.returned_at) {
    const text = untilTime(loan.inspect_until ?? loan.returned_at, now);
    return is_owner
      ? needed({ title: `Is “${title}” in the same condition?`, text })
      : calm(`${name} looks at the item`);
  }
  if (loan.is_overdue) {
    const text = overdueWords(loan.return_by, now);
    return is_owner ? calm(text) : needed({ title: `Please return “${title}”`, text });
  }
  const until = momentWords(loan.return_by, now);
  return calm(is_owner ? `${name} returns it by ${until}` : `Return it by ${until}`);
}
