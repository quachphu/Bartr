import { space } from '@bartr/design-tokens';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { ExchangeGate } from '@/components/exchange-gate';
import { Heading } from '@/components/heading';
import { ItemSummary, TwoItems } from '@/components/item-sides';
import { PriceRows } from '@/components/price-details';
import { Photo } from '@/components/photo';
import { ProblemRow } from '@/components/problem-row';
import { Screen } from '@/components/screen';
import { Timeline, type TimelineStep } from '@/components/timeline';
import type { Exchange } from '@/lib/backend';
import { mainItem, momentWords } from '@/lib/exchange-words';
import { goBack } from '@/lib/go-back';
import { showMoney } from '@/lib/money';
import { useExchangePhotos } from '@/lib/queries';

import { LoanRecord } from './loan-record';

const numberWords = ({ number }: Exchange) => `D-${String(number)}`;

/** What happened, from what the database saved. */
function recordOf(exchange: Exchange): TimelineStep[] {
  const { kind, created_at, plan, me, them, ended_at, other, payment } = exchange;
  const later = (...moments: (string | null | undefined)[]) =>
    moments.every(Boolean) ? [...(moments as string[])].sort().at(-1) : undefined;
  const steps: [string, string | null | undefined, string?][] = [
    [
      {
        ...{ sale: 'Offer accepted', swap: 'Terms agreed' },
        ...{ gift: 'Student chosen', loan: 'Request accepted' },
      }[kind],
      created_at,
    ],
    ['Meetup agreed', plan?.starts_at, plan?.place.name],
    ['Both arrived', later(me.arrived_at, them?.arrived_at)],
    ['Photos by both students', later(me.photos_ok_at, them?.photos_ok_at)],
    [
      kind === 'swap' ? 'Final check by both' : 'Item checked',
      kind === 'swap'
        ? later(me.checked_at, them?.checked_at)
        : (me.checked_at ?? them?.checked_at),
      kind === 'swap' ? undefined : me.checked_at ? 'By you' : `By ${other.preferred_name}`,
    ],
    ['Code confirmed', ended_at, 'Ownership changed at this moment'],
    [
      'Payment completed',
      payment && ended_at,
      payment ? showMoney(payment.total_cents) : undefined,
    ],
  ];
  return steps.flatMap(([title, moment, more]) =>
    moment
      ? [{ title, text: [momentWords(moment), more].filter(Boolean).join('. '), state: 'done' }]
      : [],
  );
}

/** Figma 8.09, 8.22 and 9.36. */
export function RecordScreen({ id }: { id: string }) {
  return (
    <ExchangeGate id={id} title="Exchange record">
      {(exchange) =>
        exchange.loan ? (
          <LoanRecord exchange={exchange} loan={exchange.loan} />
        ) : (
          <Record exchange={exchange} />
        )
      }
    </ExchangeGate>
  );
}

function Record({ exchange }: { exchange: Exchange }) {
  const { kind, gives, receives, other, payment } = exchange;
  const item = mainItem(exchange);
  return (
    <Screen title={`Exchange ${numberWords(exchange)}`} onBack={goBack}>
      <Heading
        title={payment?.is_mine ? 'Receipt' : kind === 'swap' ? 'Swap record' : 'Exchange record'}
        text="Both students see the same record. It cannot be changed afterwards."
      />
      {kind === 'swap' ? (
        <>
          <TwoItems
            first={{ items: receives, caption: 'You received' }}
            second={{ items: gives, caption: `${other.preferred_name} received` }}
          />
          <RecordPhotos exchange={exchange} />
        </>
      ) : (
        item && <ItemSummary item={item} text={payment ? undefined : 'Free'} />
      )}
      {payment && (
        <PriceRows
          price={payment}
          receiver={payment.is_mine ? `${other.preferred_name} receives` : 'You receive'}
          pays="Total"
        />
      )}
      <Timeline steps={recordOf(exchange)} />
      <AppText kind="bodySm" color="textSecondary">
        Our team uses this record only if one of you asks for help.
      </AppText>
      <ProblemRow title="Get help with this exchange" exchange={exchange.id} />
    </Screen>
  );
}

function RecordPhotos({ exchange: { id, gives, receives } }: { exchange: Exchange }) {
  const photos = useExchangePhotos(id).data ?? [];
  if (photos.length === 0) return null;
  const nameOf = (item: string | null) =>
    [...gives, ...receives].find((one) => one.id === item)?.title ?? 'The item';
  return (
    <View style={styles.photos}>
      {photos.map(({ id: photo, item_id, url }) => (
        <Photo
          key={photo}
          source={{ uri: url, cacheKey: photo }}
          alt={`${nameOf(item_id)}, at the meetup`}
          width={104}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: space[8] },
});
