import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { LendDays, LoanLength } from '@/components/lend-days';
import { LinkRow } from '@/components/list-row';
import { PriceRow } from '@/components/price-row';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import type { LendChoices } from '@/lib/backend';
import { changeDraft, useDraft } from '@/lib/draft-store';
import { goBack } from '@/lib/go-back';
import { amountOf, centsOf, missingWay } from '@/lib/item-draft';
import { showMoney } from '@/lib/money';
import { useLendChoices, useStart } from '@/lib/queries';

import { FormScreen } from './form-screen';
import { SetupNote } from './setup-note';

const title = 'Lend';

/** Figma 4.30 and 14.41. */
export function LendScreen() {
  const choices = useLendChoices();
  return (
    <QueryGate query={useStart()} title={title}>
      {({ prices }) => (
        <QueryGate query={choices} title={title}>
          {(limits) => <LoanRules limits={limits} fee={prices?.loan?.fixed_cents} />}
        </QueryGate>
      )}
    </QueryGate>
  );
}

const notAnAmount = 'Please write an amount, such as 25 or 25.50';
function problemOf(text: string, cents: number | undefined, most: number): string | undefined {
  if (text.trim() === '') return undefined;
  if (cents === undefined) return notAnAmount;
  return cents > most ? `The highest amount is ${showMoney(most)} at the moment` : undefined;
}
const blockedWords = (count: number) =>
  count === 0
    ? 'No day is blocked'
    : count === 1
      ? '1 day is blocked'
      : `${String(count)} days are blocked`;

function LoanRules({ limits, fee }: { limits: LendChoices; fee?: number }) {
  const draft = useDraft();
  const value = centsOf(draft.value);
  const rental = amountOf(draft.rental);
  const valueProblem = problemOf(draft.value, value, limits.most_value_cents);
  const rentalProblem = problemOf(draft.rental, rental, limits.most_cents);
  const isFine = !valueProblem && !rentalProblem;
  const blocked = draft.blockedDays.filter((day) => day >= limits.first_day).length;
  return (
    <FormScreen
      title={title}
      missing={isFine ? missingWay({ ...draft, way: 'borrow' }) : ['amounts that are possible']}
      next="View preview"
      onNext={() => router.push('/new-item/preview')}
    >
      <Heading title="Set the rules for your loan" text="You remain the owner of the item." />
      <SetupNote before="your first loan" />
      <TextField
        label="Value of the item"
        before="$"
        inputMode="decimal"
        maxLength={9}
        value={draft.value}
        problem={valueProblem}
        help={`At most ${showMoney(limits.most_value_cents)}. It is also the card hold, and the most a borrower can pay.`}
        onChangeText={(text) => changeDraft({ way: 'borrow', value: text })}
      />
      <TextField
        label="Rental price"
        before="$"
        inputMode="decimal"
        maxLength={9}
        value={draft.rental}
        problem={rentalProblem}
        help="You receive all of it. You may also choose $0.00."
        onChangeText={(text) => changeDraft({ way: 'borrow', rental: text })}
      />
      <LoanLength hours={draft.hours} onChange={(hours) => changeDraft({ way: 'borrow', hours })} />
      <View>
        <LinkRow
          icon="calendar"
          title="Days when it is available"
          detail={blockedWords(blocked)}
          onPress={() => router.push('/new-item/days')}
        />
        <LinkRow
          icon="info"
          title="What you should know before you lend"
          onPress={() => router.push('/new-item/before-you-lend')}
        />
      </View>
      {isFine && value !== undefined && rental !== undefined && fee !== undefined && (
        <View>
          <PriceRow label="Rental price" note="You receive this" amount={showMoney(rental)} />
          <PriceRow
            label="Service fee"
            note="The borrower pays this to BARTR"
            amount={showMoney(fee)}
          />
          <PriceRow
            total
            label="The borrower pays"
            note="This total is shown on every item"
            amount={showMoney(rental + fee)}
          />
          <PriceRow
            hold
            label="Card hold"
            note="The item value. Not a charge"
            amount={showMoney(value)}
          />
        </View>
      )}
      <AppText kind="bodySm" color="textSecondary">
        A borrower should know how to care for it. Please write this in the description.
      </AppText>
    </FormScreen>
  );
}

/** Figma 4.40. The days are sent together with the listing. */
export function DraftDaysScreen() {
  return (
    <QueryGate query={useLendChoices()} title="Available days">
      {(limits) => <DraftDays limits={limits} />}
    </QueryGate>
  );
}

function DraftDays({ limits }: { limits: LendChoices }) {
  const draft = useDraft();
  const [days, setDays] = useState<string[]>([...draft.blockedDays]);
  const [hours, setHours] = useState(draft.hours);
  const save = () => {
    changeDraft({ blockedDays: days, hours });
    goBack();
  };
  return (
    <Screen title="Available days" onBack={goBack} footer={<Button label="Save" onPress={save} />}>
      <LendDays
        first={limits.first_day}
        last={limits.last_day}
        days={days}
        hours={hours}
        onDays={setDays}
        onHours={setHours}
      />
    </Screen>
  );
}

/** Figma 11.29. */
export function BeforeYouLendScreen() {
  const most = useLendChoices().data?.most_value_cents;
  return (
    <Screen
      title="Lending"
      onBack={goBack}
      footer={<Button label="I understand" onPress={goBack} />}
    >
      <Heading
        title="What you should know before you lend"
        text="Please read this before you lend."
      />
      <InfoRow
        icon="tag"
        title="Choose a fair value"
        text={`The price of a similar used item today${most ? `, at most ${showMoney(most)}` : ''}.`}
      />
      <InfoRow
        icon="card"
        title="A card hold at the pickup"
        text="It is the item value, not a charge. Without it, please keep the item."
      />
      <InfoRow
        icon="camera"
        title="Photos at the pickup and at the return"
        text="They show how the item looked. A person compares them if there is a question."
      />
      <InfoRow
        icon="clock"
        title="Choose “Inspect later” if you are not sure"
        text="You then have 48 hours to report damage. After “Accept and complete” you cannot."
      />
      <InfoRow
        icon="alert"
        title="What we cannot promise"
        text="Payment for damage or loss is not guaranteed, and BARTR is not insurance. Please do not lend an item you cannot replace."
      />
    </Screen>
  );
}
