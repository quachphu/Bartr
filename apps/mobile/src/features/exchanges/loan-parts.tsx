import { router } from 'expo-router';

import { LinkCard } from '@/components/link-card';
import type { Exchange, Loan, Plan } from '@/lib/backend';
import { whenWords } from '@/lib/exchange-words';
import { showMoney } from '@/lib/money';

export type LoanProps = { exchange: Exchange; loan: Loan };

/** The borrower can confirm a new card hold from every page of the loan. */
export function NewHoldCard({ exchange, loan }: LoanProps) {
  if (exchange.is_owner || !loan.hold?.asks_new) return null;
  return (
    <LinkCard
      icon="refresh"
      title="Please confirm a new card hold"
      text={`${showMoney(loan.value_cents)}, not a charge. The old one ends soon.`}
      onPress={() => router.push(`/exchanges/pay?id=${exchange.id}`)}
    />
  );
}

/** The button of both students until the item is back: plan the return, or see the plan. */
export function nextForReturn({ id, plan, idea, other }: Exchange, label: string) {
  const meetup = `/exchanges/meetup?id=${id}` as const;
  if (plan) return { label: 'View the meetup', place: meetup };
  if (idea) {
    const words = idea.is_mine ? 'View my plan' : `View the plan from ${other.preferred_name}`;
    return { label: words, place: meetup };
  }
  return { label, place: `/exchanges/place?id=${id}` as const };
}
/** Where the plan for the return stands, for a list of steps. */
export function returnPlanWords({ plan, idea, other }: Exchange): string | undefined {
  if (plan) return `${plan.place.name}, ${whenWords(plan.starts_at)}`;
  if (!idea) return undefined;
  const whose = idea.is_mine ? 'Your idea' : `The idea of ${other.preferred_name}`;
  return `${whose}: ${whenWords(idea.starts_at)}`;
}

/** The return time as an entry for the calendar. The place is not known yet, so it only says the campus. */
export const returnEntry = ({ campus }: Exchange, { return_by }: Loan): Plan => ({
  ...{ id: 'return', starts_at: return_by, note: '', is_mine: true },
  place: { id: 'campus', name: campus, note: '' },
});
