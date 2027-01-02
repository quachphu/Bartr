import { View } from 'react-native';

import type { Gift, Item, Swap } from '@/lib/backend';
import { dayWords, listWords, weekWords } from '@/lib/item-words';
import { showMoney } from '@/lib/money';

import { FactRow } from './list-row';

/** What the owner would like to receive. */
export function SwapDetails({ swap }: { swap: Swap }) {
  return (
    <View>
      <FactRow icon="swap" title="Would like in exchange" detail={listWords(swap.kinds, 'or')} />
      <FactRow icon="ruler" title="Sizes that fit" detail={listWords(swap.sizes, 'or')} />
      {swap.wish !== '' && <FactRow icon="chat" title="Wish" detail={swap.wish} />}
    </View>
  );
}

/** Figma 4.35 and 10.01. The value is known before anybody asks. */
export function LoanDetails({ loan }: { loan: NonNullable<Item['lend']> }) {
  return (
    <View>
      <FactRow icon="clock" title="Longest loan" detail={`${String(loan.hours)} hours`} />
      <FactRow
        icon="refresh"
        title="Card hold"
        detail={`${showMoney(loan.value_cents)}, not a charge. It ends after the return`}
      />
    </View>
  );
}

type GiftDetailsProps = { gift: Partial<Gift>; askUntil: string; places: readonly string[] };

/** Days and places are for members only, so a guest sees just the last day. */
export function GiftDetails({ gift, askUntil, places }: GiftDetailsProps) {
  return (
    <View>
      <FactRow icon="clock" title="Students may ask until" detail={dayWords(askUntil)} />
      {gift.meet_days && gift.meet_days.length > 0 && (
        <FactRow icon="calendar" title="Can meet on" detail={weekWords(gift.meet_days)} />
      )}
      {places.length > 0 && (
        <FactRow icon="pin" title="Can meet at" detail={listWords(places, 'or')} />
      )}
      {gift.note && <FactRow icon="chat" title="A few words" detail={gift.note} />}
    </View>
  );
}
