import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { ItemSummary } from '@/components/item-sides';
import { LinkRow } from '@/components/list-row';
import { MessageRow } from '@/components/message-row';
import { MonthCalendar } from '@/components/month-calendar';
import { PersonRow } from '@/components/person-row';
import { PriceRow } from '@/components/price-row';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { Timeline } from '@/components/timeline';
import {
  acceptWithStripe,
  answerOffer,
  suggestDays,
  takeOtherDays,
  withdrawOffer,
  type Item,
  type LendChoices,
  type LoanRequest,
  type Offer,
} from '@/lib/backend';
import { daysOf, longDayWords, rangeFrom, rangeWords } from '@/lib/days';
import { enter, finishAt } from '@/lib/enter';
import { capital, leftWords, momentWords, untilWords } from '@/lib/exchange-words';
import { goBack } from '@/lib/go-back';
import { showMoney } from '@/lib/money';
import { useExchangeAction, useItem, useLendChoices, useOffer } from '@/lib/queries';

type LoanOffer = { offer: Offer; loan: LoanRequest };
const wordsOf = ({ first_day, last_day }: { first_day: string; last_day: string }) =>
  rangeWords(first_day, last_day);

/** Figma 10.05 and 10.30. */
export function SentLoan({ offer, loan }: LoanOffer) {
  const { item, other, created_at, answer_by, price } = offer;
  const [asks, setAsks] = useState(false);
  const takeBack = useExchangeAction(() => withdrawOffer(offer.id));
  const name = other.preferred_name;
  return (
    <Screen
      onClose={() => enter('/exchanges')}
      footer={
        <>
          <ProblemBanner problem={takeBack.error} />
          <Button label="View my exchanges" onPress={() => enter('/exchanges')} />
          <Button look="quiet" label="Withdraw my request" onPress={() => setAsks(true)} />
        </>
      }
    >
      <Heading
        title={`Your request is with ${name}`}
        text="Nothing is charged before the pickup."
      />
      <ItemSummary item={item} text={`${wordsOf(loan)}, ${showMoney(price?.total_cents ?? 0)}`} />
      <Timeline
        steps={[
          { title: 'Request sent', text: momentWords(created_at), state: 'done' },
          {
            title: `${name} answers`,
            text: answer_by ? capital(untilWords(answer_by)) : 'We will inform you',
            state: 'now',
          },
          { title: 'Pick it up', text: longDayWords(loan.first_day), state: 'next' },
          { title: 'Return it', text: longDayWords(loan.last_day), state: 'next' },
        ]}
      />
      <MessageRow item={item.id} other={other} />
      <LinkRow
        icon="hanger"
        title="View the item"
        onPress={() => router.push(`/items/${item.id}`)}
      />
      <ConfirmDialog
        visible={asks}
        title="Would you like to withdraw your request?"
        text={`${name} can no longer accept it. You can send a new one later.`}
        confirm="Withdraw"
        cancel="Keep my request"
        loading={takeBack.isPending}
        onCancel={() => setAsks(false)}
        onConfirm={() =>
          takeBack.mutate(undefined, {
            onSuccess: () => enter('/exchanges'),
            onError: () => setAsks(false),
          })
        }
      />
    </Screen>
  );
}

/** Figma 10.26: the lender cannot on these days, and suggests others. */
export function OtherDays({ offer, loan }: LoanOffer) {
  const { item, other, price, answer_by } = offer;
  const name = other.preferred_name;
  const idea = loan.idea ?? loan;
  const take = useExchangeAction(() => takeOtherDays(offer.id));
  const decline = useExchangeAction(() => withdrawOffer(offer.id));
  return (
    <Screen
      title="Request"
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={take.error ?? decline.error} />
          <Button
            label={`Take ${wordsOf(idea)}`}
            loading={take.isPending}
            disabled={decline.isPending}
            onPress={() =>
              take.mutate(undefined, {
                onSuccess: ({ exchange_id: id }) => finishAt(`/exchanges/${id ?? ''}`),
              })
            }
          />
          <Button
            look="secondary"
            label="No, thank you"
            loading={decline.isPending}
            disabled={take.isPending}
            onPress={() => decline.mutate(undefined, { onSuccess: () => enter('/exchanges') })}
          />
        </>
      }
    >
      <Heading
        title={`${name} suggests other days`}
        text={`${wordsOf(loan)} is not possible. These days are available.`}
      />
      <ItemSummary item={item} text={wordsOf(idea)} />
      <InfoRow icon="calendar" title="Pick it up" text={longDayWords(idea.first_day)} />
      <InfoRow icon="refresh" title="Return it" text={longDayWords(idea.last_day)} />
      <PriceRow
        label="You pay"
        note="The same price. Nothing is charged today"
        amount={showMoney(price?.total_cents ?? 0)}
      />
      {answer_by && <InfoRow icon="clock" title={`${leftWords(answer_by)} to answer`} />}
      <MessageRow item={item.id} other={other} />
    </Screen>
  );
}

const times = (count: number, never: string) =>
  count === 0 ? never : count === 1 ? '1 time' : `${String(count)} times`;

/** Figma 11.03 and 11.14. */
export function ReceivedLoan({ offer, loan }: LoanOffer) {
  const { item, other, message, answer_by, price } = offer;
  const [asks, setAsks] = useState(false);
  const name = other.preferred_name;
  const accept = useExchangeAction(() => acceptWithStripe(offer.id));
  const decline = useExchangeAction(() => answerOffer(offer.id, false));
  return (
    <Screen
      title="Request"
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={accept.error ?? decline.error} />
          <Button
            label="Accept this request"
            loading={accept.isPending}
            onPress={() =>
              accept.mutate(undefined, {
                onSuccess: ({ exchange_id: id }) => finishAt(`/exchanges/${id ?? ''}`),
              })
            }
          />
          <Button
            look="secondary"
            label="Suggest other days"
            disabled={accept.isPending}
            onPress={() => router.push(`/offers/other-days?id=${offer.id}`)}
          />
          <Button look="quiet" label="Decline" onPress={() => setAsks(true)} />
        </>
      }
    >
      <ItemSummary item={item} text={wordsOf(loan)} />
      {loan.idea && (
        <Banner
          tone="info"
          title={`You suggested ${wordsOf(loan.idea)}`}
          text={`${name} can take these days. You can still accept the first ones.`}
        />
      )}
      <PersonRow person={other} />
      <View>
        <InfoRow icon="borrow" title="Borrowed before" text={times(loan.borrowed, 'Not yet')} />
      </View>
      <View>
        <InfoRow icon="clock" title="Returned late" text={times(loan.late, 'Never')} />
      </View>
      {message !== '' && (
        <Card tinted>
          <AppText>{message}</AppText>
        </Card>
      )}
      <MessageRow isOwner item={item.id} other={other} />
      <View>
        <AppText kind="titleSm" heading>
          What you receive
        </AppText>
        <PriceRow
          label="Rental price"
          note="You receive all of it after the loan"
          amount={showMoney(price?.item_cents ?? 0)}
        />
        <PriceRow
          hold
          label={`Card hold for ${name}`}
          note="Placed at the pickup. Not a guarantee"
          amount={showMoney(loan.value_cents)}
        />
      </View>
      {answer_by && <InfoRow icon="clock" title={`${leftWords(answer_by)} to answer`} />}
      <ConfirmDialog
        visible={asks}
        title="Would you like to decline this request?"
        text={`${name} will receive a courteous message and will not be charged.`}
        confirm="Decline"
        cancel="Go back"
        loading={decline.isPending}
        onCancel={() => setAsks(false)}
        onConfirm={() =>
          decline.mutate(undefined, {
            onSuccess: () => enter('/exchanges'),
            onError: () => setAsks(false),
          })
        }
      />
    </Screen>
  );
}

/** Figma 11.01, opened by "Suggest other days". */
export function OtherDaysScreen({ id }: { id: string }) {
  return (
    <QueryGate query={useOffer(id)} title="Other days">
      {(offer) =>
        offer.loan && offer.state === 'waiting' && !offer.is_mine ? (
          <LoadDays offer={offer} loan={offer.loan} />
        ) : (
          <Screen title="Other days" onBack={goBack}>
            <Heading title="This request has ended" />
          </Screen>
        )
      }
    </QueryGate>
  );
}
function LoadDays({ offer, loan }: LoanOffer) {
  const choices = useLendChoices();
  return (
    <QueryGate query={useItem(offer.item.id)} title="Other days">
      {(item) => (
        <QueryGate query={choices} title="Other days">
          {(limits) => <ChooseOther {...{ offer, loan, item, limits }} />}
        </QueryGate>
      )}
    </QueryGate>
  );
}
type ChooseOtherProps = LoanOffer & { item: Item; limits: LendChoices };
function ChooseOther({ offer, loan, item, limits }: ChooseOtherProps) {
  const [first, setFirst] = useState<string>();
  const send = useExchangeAction((day: string) => suggestDays(offer.id, day));
  const count = daysOf(loan.first_day, loan.last_day).length;
  const taken = item.lend?.taken_days ?? [];
  const range = first ? rangeFrom(first, count) : undefined;
  const isFree =
    range !== undefined &&
    range.last <= limits.last_day &&
    !daysOf(range.first, range.last).some((day) => taken.includes(day));
  return (
    <Screen
      title="Other days"
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={send.error} />
          <Button
            label="Send these days"
            disabled={!isFree}
            loading={send.isPending}
            onPress={() => first && send.mutate(first, { onSuccess: goBack })}
          />
        </>
      }
    >
      <Heading
        title="Which days suit you better?"
        text={`Please press the day of the pickup. The loan stays ${count === 1 ? '1 day' : `${String(count)} days`} long.`}
      />
      <MonthCalendar
        first={rangeFrom(limits.first_day, 2).last}
        last={limits.last_day}
        closed={taken}
        range={range}
        onPress={setFirst}
      />
      <AppText accessibilityLiveRegion="polite">
        {!range
          ? 'Crossed-out days are not available.'
          : isFree
            ? `${rangeWords(range.first, range.last)}. ${offer.other.preferred_name} decides about it.`
            : 'One of these days is not available. Please choose another first day.'}
      </AppText>
    </Screen>
  );
}
