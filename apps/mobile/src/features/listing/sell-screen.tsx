import { router } from 'expo-router';
import { View } from 'react-native';

import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { Heading } from '@/components/heading';
import { PriceRow } from '@/components/price-row';
import { QueryGate } from '@/components/query-gate';
import { TextField } from '@/components/text-field';
import type { PriceRule, Selling } from '@/lib/backend';
import { changeDraft, useDraft } from '@/lib/draft-store';
import { centsOf, missingWay } from '@/lib/item-draft';
import { feeOf, feeWords, showMoney } from '@/lib/money';
import { useEarnings, useSelling, useStart } from '@/lib/queries';

import { FormScreen } from './form-screen';

const title = 'Sell';

/** Figma 4.08. The seller sees what a buyer pays before the listing is published. */
export function SellScreen() {
  const selling = useSelling();
  return (
    <QueryGate query={useStart()} title={title}>
      {({ prices }) => (
        <QueryGate query={selling} title={title}>
          {(limits) => <SetPrice limits={limits} rule={prices?.purchase} />}
        </QueryGate>
      )}
    </QueryGate>
  );
}

function SetPrice({ limits, rule }: { limits: Selling; rule?: PriceRule }) {
  const draft = useDraft();
  const setup = useEarnings().data?.state;
  const { least_cents: least, most_cents: most } = limits;
  const cents = centsOf(draft.price);
  const problem =
    draft.price.trim() === ''
      ? undefined
      : cents === undefined
        ? 'Please write an amount, such as 25 or 25.50'
        : cents < least
          ? `The lowest price is ${showMoney(least)}`
          : cents > most
            ? `The highest price for you is ${showMoney(most)} at the moment`
            : undefined;
  const fee = cents !== undefined && !problem && rule ? feeOf(cents, rule) : undefined;
  return (
    <FormScreen
      title={title}
      missing={problem ? ['a price that is possible'] : missingWay({ ...draft, way: 'sell' })}
      next="View preview"
      onNext={() => router.push('/new-item/preview')}
    >
      <Heading title="Set your price" text="You receive the full price that you set." />
      {setup !== undefined && setup !== 'ready' && (
        <>
          <Banner
            tone="info"
            title="One short setup before your first sale"
            text="Stripe checks who receives the money. What you wrote here is saved."
          />
          <Button
            look="secondary"
            label="Set up your earnings"
            onPress={() => router.push('/earnings')}
          />
        </>
      )}
      <TextField
        label="Your price"
        before="$"
        inputMode="decimal"
        maxLength={9}
        value={draft.price}
        problem={problem}
        help={`From ${showMoney(least)} to ${showMoney(most)}`}
        onChangeText={(price) => changeDraft({ way: 'sell', price })}
      />
      {cents !== undefined && fee !== undefined && rule && (
        <View>
          <PriceRow
            label="You receive"
            note="The full price you set, without any deduction"
            amount={showMoney(cents)}
          />
          <PriceRow
            label="Service fee, paid by the buyer"
            note={feeWords(rule)}
            amount={showMoney(fee)}
          />
          <PriceRow
            total
            label="Buyer pays"
            note="This total is shown on every item"
            amount={showMoney(cents + fee)}
          />
        </View>
      )}
    </FormScreen>
  );
}
