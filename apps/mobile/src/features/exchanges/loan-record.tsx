import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Heading } from '@/components/heading';
import { ItemSummary } from '@/components/item-sides';
import { PriceRow } from '@/components/price-row';
import { ProblemBanner } from '@/components/problem-banner';
import { ProblemRow } from '@/components/problem-row';
import { Screen } from '@/components/screen';
import { Timeline, type TimelineStep } from '@/components/timeline';
import { rangeWords } from '@/lib/days';
import { mainItem, momentWords } from '@/lib/exchange-words';
import { goBack } from '@/lib/go-back';
import { showMoney } from '@/lib/money';
import { useExchangePhotos } from '@/lib/queries';

import { LoanPhotoSet } from './loan-photos';
import type { LoanProps } from './loan-parts';

/** What happened, from what the database saved. */
function stepsOf({ exchange, loan }: LoanProps): TimelineStep[] {
  const { created_at, ended_at, state } = exchange;
  const { picked_up_at, returned_at, decision } = loan;
  const steps: [string, string | null | undefined, string?][] = [
    ['Request accepted', created_at],
    ['Pickup confirmed with a code', picked_up_at],
    ['Return confirmed with a code', returned_at],
    [
      'Amount decided',
      decision?.decided_at,
      decision ? `${showMoney(decision.cents)}. ${decision.words}` : undefined,
    ],
    ['Loan complete', state === 'done' && !decision ? ended_at : null],
    ['Loan cancelled', state === 'cancelled' ? ended_at : null],
  ];
  return steps.flatMap(([title, moment, more]) =>
    moment
      ? [{ title, text: [momentWords(moment), more].filter(Boolean).join('. '), state: 'done' }]
      : [],
  );
}

/** Figma 10.35 and 11.21. */
export function LoanRecord({ exchange, loan }: LoanProps) {
  const { id, number, is_owner: isLender, other } = exchange;
  const photos = useExchangePhotos(id);
  const taken = photos.data ?? [];
  const name = other.preferred_name;
  const item = mainItem(exchange);
  const isPaid = loan.picked_up_at !== null;
  return (
    <Screen title={`Loan D-${String(number)}`} onBack={goBack}>
      <Heading
        title="Loan record"
        text="Both of you see the same photos. They cannot be changed."
      />
      {item && (
        <ItemSummary
          item={item}
          text={`${rangeWords(loan.first_day, loan.last_day)}, ${isLender ? 'lent to' : 'borrowed from'} ${name}`}
        />
      )}
      <ProblemBanner problem={photos.error} />
      <LoanPhotoSet title="Pickup" photos={taken.filter(({ at_return }) => !at_return)} />
      <LoanPhotoSet title="Return" photos={taken.filter(({ at_return }) => at_return)} />
      <Timeline steps={stepsOf({ exchange, loan })} />
      <View>
        <PriceRow label="Rental price" amount={showMoney(loan.rental_cents)} />
        {!isLender && (
          <>
            <PriceRow label="Service fee" amount={showMoney(loan.fee_cents)} />
            <PriceRow
              total
              label={isPaid ? 'You paid' : 'You pay at the pickup'}
              amount={showMoney(loan.total_cents)}
            />
          </>
        )}
        <PriceRow
          hold
          label="Card hold"
          note={holdWords({ exchange, loan })}
          amount={showMoney(loan.value_cents)}
        />
      </View>
      <AppText kind="bodySm" color="textSecondary">
        Our team uses this record only if one of you asks for help.
      </AppText>
      <ProblemRow title="Get help with this loan" exchange={id} />
    </Screen>
  );
}

function holdWords({ exchange, loan }: LoanProps): string {
  if (!loan.picked_up_at) return 'Not a charge. It begins at the pickup';
  if (exchange.state === 'open') return 'Not a charge. It ends after the return is accepted';
  const { decision } = loan;
  return decision && decision.cents > 0
    ? 'It has ended. The decided amount is in the list above'
    : 'It has ended and was not charged';
}
