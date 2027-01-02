import type { Plan } from '@/lib/backend';
import { clockWords, dayAndMonth, inDaysWords } from '@/lib/exchange-words';

import { InfoRow } from './info-row';

type PlanRowsProps = { plan: Pick<Plan, 'starts_at' | 'place'> };

/** Where, which day and at what time. */
export function PlanRows({ plan: { place, starts_at } }: PlanRowsProps) {
  return (
    <>
      <InfoRow icon="pin" title={place.name} text={place.note || undefined} />
      <InfoRow icon="calendar" title={dayAndMonth(starts_at)} text={inDaysWords(starts_at)} />
      <InfoRow icon="clock" title={clockWords(starts_at)} text="Takes about 10 minutes" />
    </>
  );
}
