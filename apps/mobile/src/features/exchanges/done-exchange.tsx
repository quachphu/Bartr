import { router } from 'expo-router';

import { Button } from '@/components/button';
import { Heading } from '@/components/heading';
import { ItemSummary, TwoItems } from '@/components/item-sides';
import { LinkRow } from '@/components/list-row';
import { ProblemRow } from '@/components/problem-row';
import { Screen } from '@/components/screen';
import { Timeline } from '@/components/timeline';
import type { Exchange } from '@/lib/backend';
import { enter } from '@/lib/enter';
import { mainItem, momentWords } from '@/lib/exchange-words';
import { showMoney } from '@/lib/money';

function wordsOf({ kind, is_owner, other, payment }: Exchange) {
  const name = other.preferred_name;
  if (payment) {
    return is_owner
      ? {
          title: 'Your item has been sold',
          text: `${name} confirmed. You receive ${showMoney(payment.item_cents)}, about 2 business days after the meetup, if no problem is reported.`,
        }
      : {
          title: 'The item is yours',
          text: `You and ${name} both confirmed. Your card was charged ${showMoney(payment.total_cents)}.`,
        };
  }
  if (kind === 'swap') {
    return { title: 'Your swap is complete', text: 'Both items have a new owner.' };
  }
  return is_owner
    ? {
        title: `${name} has your item`,
        text: 'Thank you for your generosity. One more item remains in use.',
      }
    : {
        title: 'The item is yours',
        text: `You and ${name} both confirmed. There is nothing to pay.`,
      };
}

/** Figma 6.09, 8.08, 9.18, 12.17 and 12.27. */
export function DoneExchange({ exchange }: { exchange: Exchange }) {
  const { id, kind, is_owner, other, gives, receives, ended_at, created_at, payment } = exchange;
  const item = mainItem(exchange);
  const exchanges = () => enter('/exchanges');
  return (
    <Screen
      onClose={exchanges}
      footer={
        <>
          {exchange.review.can_write && (
            <Button
              label={`Review ${other.preferred_name}`}
              onPress={() => router.push(`/exchanges/rate?id=${id}`)}
            />
          )}
          <Button
            look={exchange.review.can_write ? 'quiet' : 'primary'}
            label="Go to my exchanges"
            onPress={exchanges}
          />
          {is_owner && (
            <Button look="secondary" label="List another item" onPress={() => enter('/list')} />
          )}
        </>
      }
    >
      <Heading
        done={payment ? 'check' : kind === 'swap' ? 'swap' : 'gift'}
        {...wordsOf(exchange)}
      />
      {kind === 'swap' ? (
        <TwoItems
          first={{ items: receives, caption: 'Now yours' }}
          second={{ items: gives, caption: `Now with ${other.preferred_name}` }}
        />
      ) : (
        item && <ItemSummary item={item} text={payment ? undefined : 'Free'} />
      )}
      <Timeline
        steps={[
          {
            title: 'Both students confirmed',
            text: momentWords(ended_at ?? created_at),
            state: 'done',
          },
        ]}
      />
      <LinkRow
        icon="info"
        title={payment?.is_mine ? 'Receipt' : kind === 'swap' ? 'Swap record' : 'Exchange record'}
        onPress={() => router.push(`/exchanges/record?id=${id}`)}
      />
      {payment && is_owner && (
        <LinkRow icon="card" title="View my earnings" onPress={() => router.push('/payments')} />
      )}
      <ProblemRow title="Report a problem" exchange={id} />
    </Screen>
  );
}
