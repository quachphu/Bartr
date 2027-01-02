import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { CheckboxRow } from '@/components/checkbox-row';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { ItemSummary } from '@/components/item-sides';
import { PriceRow } from '@/components/price-row';
import { ProblemBanner } from '@/components/problem-banner';
import { Screen } from '@/components/screen';
import { checkPayment, openPayment } from '@/lib/backend';
import { isHeld, mainItem, momentWords, whenWords } from '@/lib/exchange-words';
import { goBack } from '@/lib/go-back';
import { useIsDark } from '@/lib/look';
import { showMoney } from '@/lib/money';
import { openPaySheet } from '@/lib/pay-sheet';
import { useExchangeAction } from '@/lib/queries';

import type { LoanProps } from './loan-parts';

/** What the borrower confirms with a card: the pickup, a new card hold, or an amount that is still open. */
export function LoanPay({ exchange, loan }: LoanProps) {
  if (!exchange.is_owner) {
    if (loan.charge?.state === 'open') return <OpenAmount exchange={exchange} loan={loan} />;
    if (loan.picked_up_at && loan.hold?.asks_new) return <NewHold {...{ exchange, loan }} />;
    if (!loan.picked_up_at && exchange.state === 'open') {
      return <PickupPayment exchange={exchange} loan={loan} />;
    }
  }
  return (
    <Screen
      title="Payment"
      onBack={goBack}
      footer={
        <Button
          label="Go to the exchange"
          onPress={() => router.dismissTo(`/exchanges/${exchange.id}`)}
        />
      }
    >
      <Heading title="There is nothing to pay" />
    </Screen>
  );
}

/** One question to the bank. Closing Stripe's sheet is not an answer, so our server asks Stripe after it. */
async function askBank(id: string, cents: number, isDark: boolean) {
  const begun = await openPayment(id, cents, true);
  if (!begun.clientSecret) return begun;
  await openPaySheet(begun.clientSecret, isDark);
  return { ...begun, state: (await checkPayment(id)).state };
}

/** Figma 10.22 and 10.44. */
function PickupPayment({ exchange, loan }: LoanProps) {
  const { id, other, payment } = exchange;
  const isDark = useIsDark();
  const [agrees, setAgrees] = useState(false);
  const [missing, setMissing] = useState(false);
  const name = other.preferred_name;
  const item = mainItem(exchange);
  const total = showMoney(loan.total_cents);
  const value = showMoney(loan.value_cents);
  const isReady = isHeld(exchange);
  const pay = useExchangeAction(async () => {
    // First the value of the item, then the price. Our server uses the same card, so there is often one sheet only.
    const hold = await askBank(id, loan.total_cents, isDark);
    if (hold.kind !== 'hold' || hold.state !== 'held') return hold;
    return askBank(id, loan.total_cents, isDark);
  });
  const refused = pay.data !== undefined && pay.data.state !== 'held' && !pay.isPending;
  const scan = () => router.replace(`/exchanges/scan?id=${id}`);
  const send = () => {
    if (!agrees) return setMissing(true);
    return pay.mutate(undefined, {
      onSuccess: ({ kind, state }) => {
        if (kind !== 'hold' && state === 'held') scan();
      },
    });
  };
  if (isReady || payment?.state === 'taking') {
    return (
      <Screen
        title="Card hold"
        onBack={goBack}
        footer={<Button label="Scan the code" onPress={scan} />}
      >
        <Heading
          done="check"
          title="Your bank confirmed both amounts"
          text={`Please scan the code of ${name} now. The loan begins with the scan.`}
        />
      </Screen>
    );
  }
  return (
    <Screen
      title="Card hold"
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={pay.error} />
          {!refused && (
            <CheckboxRow
              label={`If a person decides on an amount after the hold has ended, BARTR may charge this card. I get a message 48 hours before.`}
              checked={agrees}
              missing={missing && !agrees}
              onChange={setAgrees}
            />
          )}
          {missing && !agrees && (
            <AppText accessibilityRole="alert" kind="bodySm" color="statusErrorText">
              Please agree before you continue.
            </AppText>
          )}
          <Button
            label={refused ? 'Use another card' : `Pay ${total} and place the hold`}
            loading={pay.isPending}
            onPress={send}
          />
          <Button
            look="quiet"
            label="Cancel the loan"
            disabled={pay.isPending}
            onPress={() => router.push(`/exchanges/cancel?id=${id}`)}
          />
        </>
      }
    >
      {refused ? (
        <>
          <Heading
            title={
              pay.data.kind === 'hold'
                ? 'Your card hold is not confirmed yet'
                : 'Your payment is not confirmed yet'
            }
            text="Nothing was charged."
          />
          <Banner
            tone="error"
            title="Please try another card"
            text={
              pay.data.kind === 'hold'
                ? `We need a card that allows a hold of ${value}.`
                : `The card hold is confirmed. Only the payment of ${total} is missing.`
            }
          />
          <InfoRow
            icon="lock"
            title={`Without a card hold, the item stays with ${name}`}
            text="This rule is the same for everyone."
          />
        </>
      ) : (
        <Heading
          title="Confirm before you take the item"
          text="You have seen the item. Please confirm the payment and the card hold."
        />
      )}
      {item && <ItemSummary item={item} text={`Return it by ${momentWords(loan.return_by)}`} />}
      <View>
        <PriceRow
          label="Rental price"
          note={`${name} receives this`}
          amount={showMoney(loan.rental_cents)}
        />
        <PriceRow
          label="Service fee"
          note="Payments, photo records and support"
          amount={showMoney(loan.fee_cents)}
        />
        <PriceRow total label="You pay" note="Charged after the scan" amount={total} />
        <PriceRow
          hold
          label="Card hold"
          note={`Not a charge. It ends when ${name} accepts the return`}
          amount={value}
        />
      </View>
      <AppText kind="bodySm" color="textSecondary">
        Your bank app may show both amounts. Stripe keeps your card details, and BARTR never sees
        your card number.
      </AppText>
    </Screen>
  );
}

/** Figma 10.48. */
function NewHold({ exchange, loan }: LoanProps) {
  const { id } = exchange;
  const isDark = useIsDark();
  const value = showMoney(loan.value_cents);
  const confirm = useExchangeAction(() => askBank(id, loan.value_cents, isDark));
  const until = loan.hold?.until;
  const leave = () => router.dismissTo(`/exchanges/${id}`);
  return (
    <Screen
      title="Card hold"
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={confirm.error} />
          {confirm.data && confirm.data.state !== 'held' && !confirm.isPending && (
            <Banner
              tone="error"
              title="The new hold is not confirmed yet"
              text="Nothing was charged. Please try again, or choose another card."
            />
          )}
          <Button
            label="Confirm the new hold"
            loading={confirm.isPending}
            onPress={() =>
              confirm.mutate(undefined, {
                onSuccess: ({ state }) => {
                  if (state === 'held') leave();
                },
              })
            }
          />
          <Button
            look="secondary"
            label="Contact our team"
            onPress={() => router.push('/help/contact')}
          />
        </>
      }
    >
      <Heading
        title={until ? `Your card hold ends ${whenWords(until)}` : 'Your card hold ends soon'}
        text="The question about the item is still open."
      />
      <InfoRow
        icon="refresh"
        title={`A new hold of ${value}, not a charge`}
        text="It replaces the old one. Your bank may show both for a short time."
      />
      <InfoRow
        icon="clock"
        title="If you do nothing"
        text="We try your saved card once. You agreed to this at the pickup."
      />
      <InfoRow
        icon="user"
        title="Nothing is taken only because time ends"
        text="A person decides first."
      />
    </Screen>
  );
}

/** Figma 10.52. */
function OpenAmount({ exchange, loan }: LoanProps) {
  const { id } = exchange;
  const isDark = useIsDark();
  const cents = loan.charge?.cents ?? 0;
  const amount = showMoney(cents);
  const pay = useExchangeAction(() => askBank(id, cents, isDark));
  const leave = () => router.dismissTo(`/exchanges/${id}`);
  return (
    <Screen
      title="Open amount"
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={pay.error} />
          {pay.data && pay.data.state !== 'charged' && !pay.isPending && (
            <Banner
              tone="error"
              title="The amount is not paid yet"
              text="Nothing was charged. Please try again, or choose another card."
            />
          )}
          <Button
            label="Pay with another card"
            loading={pay.isPending}
            onPress={() =>
              pay.mutate(undefined, {
                onSuccess: ({ state }) => {
                  if (state === 'charged') leave();
                },
              })
            }
          />
          <Button
            look="secondary"
            label="Contact our team"
            onPress={() => router.push('/help/contact')}
          />
        </>
      }
    >
      <Heading
        title={`Your card refused ${amount}`}
        text="We tried two times. We do not try again."
      />
      <InfoRow icon="lock" title="Buying and borrowing wait" text="Until the amount is paid." />
      <InfoRow
        icon="checkCircle"
        title="What still works"
        text="Returning items, giving away, and swapping without cash."
      />
      {loan.decision && <InfoRow icon="info" title="The reason" text={loan.decision.words} />}
    </Screen>
  );
}
