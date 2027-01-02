import { router } from 'expo-router';
import { useState } from 'react';

import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { ExchangeGate } from '@/components/exchange-gate';
import { ExchangeMessage } from '@/components/exchange-message';
import { Heading } from '@/components/heading';
import { ItemSummary, TwoItems } from '@/components/item-sides';
import { LinkRow } from '@/components/list-row';
import { MyListingRow } from '@/components/my-listing-row';
import { PersonRow } from '@/components/person-row';
import { ProblemBanner } from '@/components/problem-banner';
import { ProblemRow } from '@/components/problem-row';
import { Screen } from '@/components/screen';
import { Timeline } from '@/components/timeline';
import { cancelExchange, type Exchange } from '@/lib/backend';
import {
  capital,
  dealWords,
  isMeetupTime,
  mainItem,
  momentWords,
  needsPayment,
  untilWords,
  whenWords,
} from '@/lib/exchange-words';
import { goBack } from '@/lib/go-back';
import { showMoney } from '@/lib/money';
import { useExchangeStep } from '@/lib/queries';

import { DoneExchange } from './done-exchange';
import { EndedExchange } from './ended-exchange';
import { LoanNow } from './loan-now';
import { MeetupDay } from './meetup-day';
import { MissedMeetup } from './missed-meetup';
import { PaymentRunning, SalePayment } from './sale-payment';

/** One address for an exchange. It always shows the step where the two students are now. */
export function ExchangeScreen({ id }: { id: string }) {
  return (
    <ExchangeGate id={id} title="Your exchange" live>
      {(exchange) => <ExchangeNow exchange={exchange} />}
    </ExchangeGate>
  );
}

function ExchangeNow({ exchange }: { exchange: Exchange }) {
  const { state, plan, idea, me, them, payment, loan } = exchange;
  if (state === 'cancelled') return <EndedExchange exchange={exchange} />;
  if (state === 'open' && payment?.state === 'taking') {
    return <PaymentRunning exchange={exchange} payment={payment} />;
  }
  if (loan) return <LoanNow exchange={exchange} loan={loan} />;
  if (state === 'done') return <DoneExchange exchange={exchange} />;
  if (payment && needsPayment(exchange))
    return <SalePayment exchange={exchange} payment={payment} />;
  if (plan && (isMeetupTime(plan.starts_at) || me.arrived_at)) {
    return <MeetupDay exchange={exchange} plan={plan} />;
  }
  if (!plan && !idea && them?.missed) return <MissedMeetup exchange={exchange} />;
  return <AgreedExchange exchange={exchange} />;
}

function agreedWords({ kind, is_owner, other, payment }: Exchange) {
  const name = other.preferred_name;
  if (payment) {
    const total = showMoney(payment.total_cents);
    return {
      title: payment.is_mine ? 'The item is reserved for you' : `${name} is buying your item`,
      text: 'Please agree together on where and when to meet.',
      step: payment.is_mine ? `Your bank holds ${total}` : `The bank of ${name} holds ${total}`,
    };
  }
  if (kind === 'swap') {
    return {
      title: 'Your swap is agreed',
      text: is_owner ? `You accepted, and ${name} can see it now.` : `${name} accepted.`,
      step: is_owner ? 'You accepted the swap' : `${name} accepted the swap`,
    };
  }
  return is_owner
    ? {
        title: `You chose ${name}`,
        text: `Please bring the item to the meetup. ${name} can see it now.`,
        step: `You chose ${name}`,
      }
    : {
        title: `${name} chose you`,
        text: 'The item is yours after the meetup. It is free of charge.',
        step: `${name} chose you`,
      };
}

/** Figma 5.07, 6.03, 8.02, 9.06, 9.22, 12.05 and 12.21: everything before the day of the meetup. */
function AgreedExchange({ exchange }: { exchange: Exchange }) {
  const { id, kind, is_owner, other, gives, receives, created_at, plan, idea, me, payment } =
    exchange;
  const name = other.preferred_name;
  const words = agreedWords(exchange);
  const item = mainItem(exchange);
  const meetup = `/exchanges/meetup?id=${id}` as const;
  const next = plan
    ? { label: 'View the meetup', place: meetup }
    : idea
      ? { label: idea.is_mine ? 'View my plan' : `View the plan from ${name}`, place: meetup }
      : { label: 'Plan the meetup', place: `/exchanges/place?id=${id}` as const };
  return (
    <Screen
      title="Your exchange"
      onBack={goBack}
      footer={<Button label={next.label} onPress={() => router.push(next.place)} />}
    >
      <Heading title={words.title} text={words.text} />
      {me.missed && !plan && (
        <Banner
          tone="warning"
          title={`${name} waited for you`}
          text="Please suggest another day, or cancel the exchange."
        />
      )}
      {kind === 'swap' ? (
        <TwoItems
          first={{ items: gives, caption: 'Please bring this item' }}
          second={{ items: receives, caption: `${name} brings this item` }}
        />
      ) : (
        item && <ItemSummary item={item} text={dealWords(exchange)} />
      )}
      <Timeline
        steps={[
          {
            title: words.step,
            text: payment ? 'It is charged after you both confirm' : momentWords(created_at),
            state: 'done',
          },
          {
            title: plan ? 'Place and time agreed' : 'Plan the meetup',
            text: plan
              ? `${plan.place.name}, ${whenWords(plan.starts_at)}`
              : idea
                ? `${idea.is_mine ? 'Your idea' : `The idea of ${name}`}: ${whenWords(idea.starts_at)}`
                : capital(untilWords(exchange.meet_before)),
            state: plan ? 'done' : 'now',
          },
          {
            title: kind === 'swap' ? 'Meet and check both items' : 'Meet and check the item',
            text: 'Please check before you scan',
            state: plan ? 'now' : 'next',
          },
          {
            title: 'Scan the code',
            text: payment
              ? `Then ${payment.is_mine ? `${name} receives` : 'you receive'} ${showMoney(payment.item_cents)}`
              : 'Then the exchange is complete',
            state: 'next',
          },
        ]}
      />
      <PersonRow person={other} />
      <ExchangeMessage exchange={exchange} />
      <MyListingRow exchange={exchange} />
      <Options exchange={exchange} isGiftForMe={kind === 'gift' && !is_owner} />
      <ProblemRow exchange={id} />
    </Screen>
  );
}

function Options({ exchange, isGiftForMe }: { exchange: Exchange; isGiftForMe: boolean }) {
  const { id, kind, plan, other } = exchange;
  const [asks, setAsks] = useState(false);
  const leave = useExchangeStep(() => cancelExchange(id, 'other_student'));
  return (
    <>
      <ProblemBanner problem={leave.error} />
      {plan && (
        <LinkRow
          icon="calendar"
          title="Change place or time"
          onPress={() => router.push(`/exchanges/change?id=${id}`)}
        />
      )}
      {isGiftForMe && (
        <LinkRow
          icon="user"
          title="Give my place to another student"
          onPress={() => setAsks(true)}
        />
      )}
      <LinkRow
        danger
        icon="close"
        title={
          isGiftForMe
            ? 'I no longer need it'
            : kind === 'gift'
              ? 'Withdraw this gift'
              : 'Cancel this exchange'
        }
        onPress={() => router.push(`/exchanges/cancel?id=${id}`)}
      />
      <ConfirmDialog
        visible={asks}
        title="Would you like to give your place to another student?"
        text={`${capital(other.preferred_name)} can then choose another student. This never counts against you.`}
        confirm="Yes, give my place to another student"
        cancel="Keep it"
        loading={leave.isPending}
        onCancel={() => setAsks(false)}
        onConfirm={() => leave.mutate(undefined, { onError: () => setAsks(false) })}
      />
    </>
  );
}
