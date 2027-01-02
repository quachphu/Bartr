import { router } from 'expo-router';

import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { ItemSummary } from '@/components/item-sides';
import { LinkRow } from '@/components/list-row';
import { PersonRow } from '@/components/person-row';
import { ExchangeMessage } from '@/components/exchange-message';
import { ProblemRow } from '@/components/problem-row';
import { Screen } from '@/components/screen';
import { Timeline } from '@/components/timeline';
import type { Exchange, Payment } from '@/lib/backend';
import { enter } from '@/lib/enter';
import { capital, inSentence, mainItem, momentWords, untilWords } from '@/lib/exchange-words';
import { goBack } from '@/lib/go-back';
import { showMoney } from '@/lib/money';

type Props = { exchange: Exchange; payment: Payment };

/** Figma 5.07 and 6.03, before the payment is confirmed. The seller keeps the item, and nobody plans yet. */
export function SalePayment({ exchange, payment }: Props) {
  const { id, other, created_at, plan } = exchange;
  const { is_mine: isBuyer, state, pay_until, item_cents, total_cents } = payment;
  const name = other.preferred_name;
  const item = mainItem(exchange);
  return (
    <Screen
      title="Your exchange"
      onBack={goBack}
      footer={
        isBuyer ? (
          <Button
            label="Confirm the payment"
            onPress={() => router.push(`/exchanges/pay?id=${id}`)}
          />
        ) : (
          <Button label="Go to my exchanges" onPress={() => enter('/exchanges')} />
        )
      }
    >
      <Heading
        title={isBuyer ? `${name} accepted` : `You accepted the offer from ${name}`}
        text={
          isBuyer
            ? 'Please confirm the payment. After that, you agree on a place and a time.'
            : `${name} confirms the payment now. We will inform you. Please keep the item until the meetup.`
        }
      />
      {state === 'ended' && (
        <Banner
          tone="warning"
          title={isBuyer ? 'The hold of your bank has ended' : `The payment of ${name} has ended`}
          text={
            isBuyer
              ? 'You were not charged. Please confirm the payment again.'
              : `${name} was not charged and was asked to confirm again. Please keep the item.`
          }
        />
      )}
      {item && (
        <ItemSummary
          item={item}
          text={
            isBuyer ? `You pay ${showMoney(total_cents)}` : `You receive ${showMoney(item_cents)}`
          }
        />
      )}
      <Timeline
        steps={[
          {
            title: isBuyer ? 'Offer accepted' : 'You accepted',
            text: momentWords(created_at),
            state: 'done',
          },
          {
            title: isBuyer ? 'Confirm the payment' : `${name} confirms the payment`,
            text: capital(untilWords(pay_until)),
            state: 'now',
          },
          {
            title: plan ? 'Meet as you agreed' : 'Plan the meetup',
            text: plan
              ? `${plan.place.name}, ${inSentence(plan.starts_at)}`
              : 'Place, day and time',
            state: 'next',
          },
          {
            title: 'Check the item and scan the code',
            text: isBuyer
              ? 'Only then your card is charged'
              : `Only then the card of ${name} is charged`,
            state: 'next',
          },
        ]}
      />
      <PersonRow person={other} />
      <ExchangeMessage exchange={exchange} />
      <LinkRow
        danger
        icon="close"
        title="Cancel this exchange"
        onPress={() => router.push(`/exchanges/cancel?id=${id}`)}
      />
      <ProblemRow exchange={id} />
    </Screen>
  );
}

/**
 * The code was right, and Stripe completes the payment. It takes a few seconds. Without an answer our server
 * asks again every minute, and this page changes by itself. Figma has no frame for this moment yet.
 */
export function PaymentRunning({ exchange, payment }: Props) {
  const { id, other, loan } = exchange;
  const isBuyer = payment.is_mine;
  return (
    <Screen onClose={() => enter('/exchanges')}>
      <Heading
        done="clock"
        title="The payment is being completed"
        text="This usually takes a few seconds. Sometimes it takes some minutes."
      />
      <Banner
        tone="warning"
        title="Please stay together"
        text={
          loan
            ? 'Please do not hand over the item yet. Wait until this page says that the loan has started.'
            : isBuyer
              ? 'Please do not exchange the item yet. Wait until this page says that it is yours.'
              : 'Please do not exchange the item yet. Wait until this page says that it has been sold.'
        }
      />
      <InfoRow
        icon="checkCircle"
        title="Nobody pays twice"
        text="You can close the app. This page shows the result when you open it again."
      />
      <InfoRow
        icon="hanger"
        title={
          isBuyer
            ? `If you have to leave, ${other.preferred_name} keeps the item`
            : 'If you have to leave, please keep the item'
        }
        text="You can meet again when the payment is clear."
      />
      <ProblemRow exchange={id} />
    </Screen>
  );
}
