import { Redirect, router, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { CheckboxRow } from '@/components/checkbox-row';
import { EmptyState } from '@/components/empty-state';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { ItemSummary } from '@/components/item-sides';
import { LinkRow } from '@/components/list-row';
import { MemberGate } from '@/components/member-gate';
import { MonthCalendar } from '@/components/month-calendar';
import { LoanRows } from '@/components/price-details';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { TextField } from '@/components/text-field';
import { codeOf, requestLoan, type BorrowChoices, type Item, type Price } from '@/lib/backend';
import { daysOf, hourWords, longDayWords, nextRange, rangeWords, type Range } from '@/lib/days';
import { enter, finishAt } from '@/lib/enter';
import { momentWords } from '@/lib/exchange-words';
import { findPlace } from '@/lib/filters';
import { goBack } from '@/lib/go-back';
import { showMoney } from '@/lib/money';
import { newKey } from '@/lib/new-key';
import { problemWords } from '@/lib/problem-words';
import { useBorrowChoices, useExchangeAction, useItem, useCanBuy } from '@/lib/queries';

const title = 'Borrow';
type Lend = NonNullable<Item['lend']>;
type Facts = { item: Item; lend: Lend; price: Price; choices: BorrowChoices };

/** Everything that both pages need. Who cannot borrow now reads why, before choosing anything. */
function BorrowGate({ id, children }: { id: string; children: (facts: Facts) => ReactNode }) {
  return <MemberGate title={title}>{() => <Load id={id}>{children}</Load>}</MemberGate>;
}
function Load({ id, children }: { id: string; children: (facts: Facts) => ReactNode }) {
  const choices = useBorrowChoices();
  return (
    <QueryGate query={useItem(id)} title={title}>
      {(item) => (
        <QueryGate query={choices} title={title}>
          {(now) => {
            const { lend, price } = item;
            if (now.stop) return <Stopped choices={now} />;
            if (lend && price && !item.is_mine) {
              return children({ item, lend, price, choices: now });
            }
            return (
              <Screen title={title} onBack={goBack}>
                <EmptyState
                  icon="borrow"
                  title="You cannot borrow this item"
                  text="The owner changed the listing, or it is your own item."
                  action="Go back"
                  onAction={goBack}
                />
              </Screen>
            );
          }}
        </QueryGate>
      )}
    </QueryGate>
  );
}

/** Figma 10.45 and 10.54. */
function Stopped({ choices }: { choices: BorrowChoices }) {
  const { stop, exchange_id: exchange, item, return_by: until } = choices;
  const canBuy = useCanBuy();
  if (stop === 'borrowing_closed' || stop === 'payments_closed' || stop === 'payments_paused') {
    return (
      <Screen
        title={title}
        onBack={goBack}
        footer={
          <>
            <Button label="Look around" onPress={() => enter('/home')} />
            <Button
              look="secondary"
              label="Read the borrowing rules"
              onPress={() => router.push('/offers/borrow-rules')}
            />
          </>
        }
      >
        <Heading
          title="Borrowing opens later"
          text={`You can already ${canBuy ? 'buy, swap' : 'swap'} and ask for free items.`}
        />
      </Screen>
    );
  }
  const words = problemWords(stop ?? '');
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <>
          <Button
            label={exchange ? 'View my borrowed item' : 'Go to my exchanges'}
            onPress={() =>
              router.push((exchange ? `/exchanges/${exchange}` : '/exchanges') as Href)
            }
          />
          <Button
            look="secondary"
            label="Look for an item to buy"
            onPress={() => router.push(findPlace({ ways: ['sell'] }))}
          />
        </>
      }
    >
      {stop === 'one_loan' ? (
        <Heading
          title="Please return your current item first"
          text="As a new user, you can borrow one item at a time."
        />
      ) : (
        <Heading {...words} />
      )}
      {item && (
        <ItemSummary item={item} text={until ? `Return it by ${momentWords(until)}` : undefined} />
      )}
      {stop === 'one_loan' && (
        <InfoRow
          icon="checkCircle"
          title="After more completed exchanges"
          text="This limit ends by itself."
        />
      )}
    </Screen>
  );
}

const from = ({ owner }: Item) => owner?.preferred_name ?? 'The owner';

/** Figma 10.02, 10.25 and 10.29. */
export function BorrowScreen({ item }: { item: string }) {
  return <BorrowGate id={item}>{(facts) => <ChooseDays {...facts} />}</BorrowGate>;
}

function ChooseDays({ item, lend, price, choices }: Facts) {
  const [chosen, setChosen] = useState<Range>();
  const taken = lend.taken_days ?? [];
  // Another student was faster, so these days are crossed out now.
  const isTaken =
    chosen !== undefined && daysOf(chosen.first, chosen.last).some((day) => taken.includes(day));
  const range = isTaken ? undefined : chosen;
  const days = Math.round(lend.hours / 24);
  const name = from(item);
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <Button
          label="Ask to borrow"
          disabled={!range}
          onPress={() =>
            range &&
            router.push(
              `/offers/borrow-check?item=${item.id}&first=${range.first}&last=${range.last}`,
            )
          }
        />
      }
    >
      <ItemSummary item={{ ...item, photo: item.photos[0]?.id ?? null }} text={`From ${name}`} />
      {isTaken && (
        <Banner
          tone="warning"
          title="These days were just taken"
          text="Please choose other days. Nothing was sent."
        />
      )}
      <MonthCalendar
        first={choices.first_day}
        last={choices.last_day}
        closed={taken}
        range={range}
        onPress={(day) => setChosen(nextRange(day, range, { most: days, taken }))}
      />
      <AppText accessibilityLiveRegion="polite">
        {range
          ? `${rangeWords(range.first, range.last)}. Crossed-out days are not available.`
          : `Please press the day of the pickup, and then the day of the return. ${days === 1 ? 'This item comes back on the same day.' : `${String(days)} days at most.`}`}
      </AppText>
      <Card>
        <LoanRows price={price} value={lend.value_cents} lender={name} />
      </Card>
      <AppText kind="bodySm" color="textSecondary">
        The return time cannot be extended. There is no late fee.
      </AppText>
    </Screen>
  );
}

type CheckProps = { item: string; first: string; last: string };
/** Figma 10.03 and 10.04. */
export function BorrowCheckScreen({ item, first, last }: CheckProps) {
  return (
    <BorrowGate id={item}>
      {(facts) =>
        // A link without days begins with the calendar.
        /^\d{4}-\d\d-\d\d$/.test(first) && /^\d{4}-\d\d-\d\d$/.test(last) ? (
          <CheckRequest {...facts} days={{ first, last }} />
        ) : (
          <Redirect href={`/offers/borrow?item=${item}`} />
        )
      }
    </BorrowGate>
  );
}

function CheckRequest({ item, lend, price, choices, days }: Facts & { days: Range }) {
  const [key, setKey] = useState(newKey);
  const [message, setMessage] = useState('');
  const [agrees, setAgrees] = useState(false);
  const [missing, setMissing] = useState(false);
  const [asks, setAsks] = useState(false);
  const name = from(item);
  const send = useExchangeAction(() =>
    requestLoan(key, item.id, days, price.total_cents, message.trim()),
  );
  const code = send.error ? codeOf(send.error) : '';
  const total = showMoney(price.total_cents);
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={send.error} />
          {code === 'days_taken' || code === 'loan_days_invalid' ? (
            <Button label="Choose other days" onPress={goBack} />
          ) : (
            <>
              <CheckboxRow
                label="I agree to the borrowing rules"
                checked={agrees}
                missing={missing && !agrees}
                onChange={setAgrees}
              />
              {missing && !agrees && (
                <AppText accessibilityRole="alert" kind="bodySm" color="statusErrorText">
                  Please agree to the rules before you continue.
                </AppText>
              )}
              <Button
                label="Continue"
                onPress={() => (agrees ? setAsks(true) : setMissing(true))}
              />
            </>
          )}
        </>
      }
    >
      <Heading title="Please review your request" />
      <ItemSummary
        item={{ ...item, photo: item.photos[0]?.id ?? null }}
        text={rangeWords(days.first, days.last)}
      />
      <LoanRows price={price} value={lend.value_cents} lender={name} />
      <AppText kind="titleSm" heading>
        What you agree to
      </AppText>
      <InfoRow
        icon="calendar"
        title={`Return it on ${longDayWords(days.last)}`}
        text={`At ${hourWords(choices.return_hour)} at the latest. It cannot be extended.`}
      />
      <InfoRow
        icon="camera"
        title="Photos before and after"
        text="A person compares them if there is a question."
      />
      <InfoRow icon="hanger" title="Return it clean" text="Please follow the words of the owner." />
      <LinkRow
        icon="info"
        title="Read the borrowing rules"
        onPress={() => router.push('/offers/borrow-rules')}
      />
      <TextField
        multiline
        label={`Message to ${name} (optional)`}
        placeholder="For example: I need it for a career fair."
        maxLength={500}
        value={message}
        onChangeText={setMessage}
      />
      <Sheet visible={asks} title="Send this request?" onClose={() => setAsks(false)}>
        <View>
          <AppText kind="bodyStrong">{`Card hold at the pickup: ${showMoney(lend.value_cents)}`}</AppText>
          <AppText>{`${total} at the pickup`}</AppText>
        </View>
        <AppText kind="bodySm" color="textSecondary">
          {`Nothing is charged today. ${name} has up to 48 hours to answer. You confirm the payment and the card hold at the pickup.`}
        </AppText>
        <Button
          label="Send my request"
          loading={send.isPending}
          onPress={() =>
            send.mutate(undefined, {
              onSuccess: ({ id }) => finishAt(`/offers/${id}`),
              onError: (problem) => {
                setAsks(false);
                // Nothing was saved, so a request with the new price is a new request.
                if (codeOf(problem) === 'price_changed') setKey(newKey());
              },
            })
          }
        />
        <Button look="quiet" label="Go back" onPress={() => setAsks(false)} />
      </Sheet>
    </Screen>
  );
}

/** Figma 10.43. */
export function BorrowRulesScreen() {
  return (
    <Screen
      title="Borrowing rules"
      onBack={goBack}
      footer={<Button label="I understand" onPress={goBack} />}
    >
      <Heading
        title="The rules are the same for everyone"
        text="They protect both students and the item."
      />
      <InfoRow
        icon="clock"
        title="At most 72 hours"
        text="You choose the days before the request. The return time cannot be extended."
      />
      <InfoRow
        icon="camera"
        title="Photos at the pickup and at the return"
        text="Both of you see the same photos."
      />
      <InfoRow
        icon="card"
        title="A card hold at the pickup"
        text="It is the item value, not a charge. It ends after the return was accepted."
      />
      <InfoRow
        icon="calendar"
        title="Late: no fee, but a clear limit"
        text="After 24 hours we open a missing item case. You cannot borrow another item until this one is back."
      />
      <InfoRow
        icon="tag"
        title="Damage: a fair repair price"
        text="You have 24 hours to answer. Then a person decides."
      />
      <InfoRow
        icon="alert"
        title="Loss: up to the item value"
        text="We never take it only because time is running out. If the hold ended, we may charge your saved card, 48 hours after a message."
      />
    </Screen>
  );
}
