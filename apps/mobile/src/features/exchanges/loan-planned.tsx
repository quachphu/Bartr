import { router } from 'expo-router';

import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { ExchangeMessage } from '@/components/exchange-message';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { ItemSummary } from '@/components/item-sides';
import { LinkRow } from '@/components/list-row';
import { PersonRow } from '@/components/person-row';
import { ProblemRow } from '@/components/problem-row';
import { Screen } from '@/components/screen';
import { Timeline } from '@/components/timeline';
import { longDayWords, rangeWords } from '@/lib/days';
import { dealWords, mainItem, momentWords, whenWords, untilTime } from '@/lib/exchange-words';
import { goBack } from '@/lib/go-back';
import { showMoney } from '@/lib/money';

import type { LoanProps } from './loan-parts';

/** Figma 10.07, 10.17 and 11.04: both agreed on the days, and nobody has the item in the hand yet. */
export function PlannedLoan({ exchange, loan }: LoanProps) {
  const { id, is_owner: isLender, other, plan, idea, me, created_at } = exchange;
  const name = other.preferred_name;
  const item = mainItem(exchange);
  const days = rangeWords(loan.first_day, loan.last_day);
  const value = showMoney(loan.value_cents);
  const meetup = `/exchanges/meetup?id=${id}` as const;
  const next = plan
    ? { label: 'View the meetup', place: meetup }
    : idea
      ? { label: idea.is_mine ? 'View my plan' : `View the plan from ${name}`, place: meetup }
      : { label: 'Plan the pickup', place: `/exchanges/place?id=${id}` as const };
  const planned = plan
    ? `${plan.place.name}, ${whenWords(plan.starts_at)}`
    : idea
      ? `${idea.is_mine ? 'Your idea' : `The idea of ${name}`}: ${whenWords(idea.starts_at)}`
      : `On ${longDayWords(loan.first_day)}`;
  return (
    <Screen
      title="Your loan"
      onBack={goBack}
      footer={<Button label={next.label} onPress={() => router.push(next.place)} />}
    >
      <Heading
        title={isLender ? `You accepted the request of ${name}` : `${name} accepted your request`}
        text={
          isLender
            ? `${name} confirms the payment and the card hold at the pickup.`
            : `The item is for you from ${days}. Nothing is charged before the pickup.`
        }
      />
      {me.missed && !plan && (
        <Banner
          tone="warning"
          title={`${name} waited for you`}
          text="Please suggest a new time on the same day, or cancel the loan."
        />
      )}
      {item && <ItemSummary item={item} text={`${days}. ${dealWords(exchange)}`} />}
      <Timeline
        steps={[
          { title: 'Request accepted', text: momentWords(created_at), state: 'done' },
          {
            title: plan ? 'Pickup agreed' : 'Plan the pickup',
            text: planned,
            state: plan ? 'done' : 'now',
          },
          {
            title: 'Photos, card hold and code',
            text: 'Together, at the pickup',
            state: plan ? 'now' : 'next',
          },
          {
            title: isLender ? 'It comes back to you' : 'Return it',
            text: untilTime(loan.return_by),
            state: 'next',
          },
          {
            title: isLender ? 'You check it' : `Your ${value} card hold ends`,
            text: isLender ? 'Then the card hold ends' : `When ${name} accepts the return`,
            state: 'next',
          },
        ]}
      />
      {isLender ? (
        <>
          <InfoRow
            icon="hanger"
            title={`Clean it before ${longDayWords(loan.first_day)}`}
            text="Please also check the pockets."
          />
          <InfoRow
            icon="lock"
            title="Keep the item until the code is confirmed"
            text="Without a card hold, please keep the item."
          />
        </>
      ) : (
        <InfoRow
          icon="camera"
          title="Take photos together"
          text="You both see how the item looks before you borrow it."
        />
      )}
      <PersonRow person={other} />
      <ExchangeMessage exchange={exchange} />
      {plan && (
        <LinkRow
          icon="calendar"
          title="Change place or time"
          onPress={() => router.push(`/exchanges/change?id=${id}`)}
        />
      )}
      <LinkRow
        danger
        icon="close"
        title="Cancel this loan"
        onPress={() => router.push(`/exchanges/cancel?id=${id}`)}
      />
      <ProblemRow exchange={id} />
    </Screen>
  );
}
