import { router } from 'expo-router';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { ExchangeGate } from '@/components/exchange-gate';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { ItemSummary } from '@/components/item-sides';
import { PriceRows } from '@/components/price-details';
import { ProblemBanner } from '@/components/problem-banner';
import { Screen } from '@/components/screen';
import { ToExchange } from '@/components/to-exchange';
import { checkPayment, openPayment, type Exchange, type Payment } from '@/lib/backend';
import { mainItem } from '@/lib/exchange-words';
import { goBack } from '@/lib/go-back';
import { useIsDark } from '@/lib/look';
import { showMoney } from '@/lib/money';
import { openPaySheet } from '@/lib/pay-sheet';
import { useExchangeAction } from '@/lib/queries';

import { LoanPay } from './loan-pay';

const title = 'Confirm the payment';

/** Figma 5.02, 5.13 and 5.32. Stripe's own sheet opens above this page. */
export function PayScreen({ id }: { id: string }) {
  return (
    <ExchangeGate id={id} title={title}>
      {(exchange) =>
        // A loan can need a card at the pickup, in the middle and also after its end.
        exchange.loan ? (
          <LoanPay exchange={exchange} loan={exchange.loan} />
        ) : exchange.state !== 'open' || exchange.payment?.state === 'taking' ? (
          <ToExchange id={id} />
        ) : exchange.payment?.is_mine ? (
          <Pay exchange={exchange} payment={exchange.payment} />
        ) : (
          <Screen title={title} onBack={goBack}>
            <Heading title="There is nothing to pay" />
          </Screen>
        )
      }
    </ExchangeGate>
  );
}

function Pay({ exchange, payment }: { exchange: Exchange; payment: Payment }) {
  const { id, other } = exchange;
  const { state, total_cents } = payment;
  const isDark = useIsDark();
  const name = other.preferred_name;
  const item = mainItem(exchange);
  const total = showMoney(total_cents);
  const done = () => router.dismissTo(`/exchanges/${id}`);
  const pay = useExchangeAction(async () => {
    const begun = await openPayment(id, total_cents);
    if (!begun.clientSecret) return begun.state;
    await openPaySheet(begun.clientSecret, isDark);
    // Closing the sheet is not an answer, so our server asks Stripe.
    return (await checkPayment(id)).state;
  });
  const isOpen = state === 'waiting' || state === 'ended';
  const notYet = pay.data === 'waiting' && isOpen;
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        isOpen ? (
          <>
            <ProblemBanner problem={pay.error} />
            {notYet && !pay.isPending && (
              <Banner
                tone="error"
                title="Your payment is not confirmed yet"
                text="You were not charged. Please try again, or choose another card."
              />
            )}
            <Button
              label={`Pay ${total}`}
              loading={pay.isPending}
              onPress={() =>
                pay.mutate(undefined, {
                  onSuccess: (now) => {
                    if (now === 'held') done();
                  },
                })
              }
            />
          </>
        ) : (
          <Button label="Go to the exchange" onPress={done} />
        )
      }
    >
      <Heading
        title={title}
        text={`${name} already accepted. You are charged only after the meetup.`}
      />
      {item && <ItemSummary item={item} text={`From ${name}`} />}
      <PriceRows price={payment} receiver={`${name} receives`} />
      <InfoRow
        icon="lock"
        title="Today your bank only holds the amount"
        text="It can look like a payment in your bank app, above all with a debit card."
      />
      <InfoRow
        icon="checkCircle"
        title="Charged after you both confirm the code"
        text="If the meetup does not take place, you are not charged."
      />
      <AppText kind="bodySm" color="textSecondary">
        Stripe keeps your card details. BARTR never sees your card number. The receipt goes to your
        school email.
      </AppText>
    </Screen>
  );
}
