import { router } from 'expo-router';

import { Button } from '@/components/button';
import { Heading } from '@/components/heading';
import { HelpRow } from '@/components/help-row';
import { ItemSummary, TwoItems } from '@/components/item-sides';
import { LinkRow } from '@/components/list-row';
import { Screen } from '@/components/screen';
import { Timeline } from '@/components/timeline';
import type { Exchange } from '@/lib/backend';
import { enter } from '@/lib/enter';
import { mainItem, momentWords } from '@/lib/exchange-words';

function wordsOf({ kind, is_owner, other }: Exchange) {
  const name = other.preferred_name;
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

/** Figma 9.18, 12.17 and 12.27. */
export function DoneExchange({ exchange }: { exchange: Exchange }) {
  const { id, number, kind, is_owner, other, gives, receives, ended_at, created_at } = exchange;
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
      <Heading done={kind === 'swap' ? 'swap' : 'gift'} {...wordsOf(exchange)} />
      {kind === 'swap' ? (
        <TwoItems
          first={{ items: receives, caption: 'Now yours' }}
          second={{ items: gives, caption: `Now with ${other.preferred_name}` }}
        />
      ) : (
        item && <ItemSummary item={item} text="Free" />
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
        title={kind === 'swap' ? 'Swap record' : 'Exchange record'}
        onPress={() => router.push(`/exchanges/record?id=${id}`)}
      />
      <HelpRow title="Report a problem" subject={`Exchange ${String(number)}`} />
    </Screen>
  );
}
