import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { ItemSummary } from '@/components/item-sides';
import { LinkRow } from '@/components/list-row';
import { PriceRow } from '@/components/price-row';
import { ProblemBanner } from '@/components/problem-banner';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { TextField } from '@/components/text-field';
import { askReview, type Exchange, type Loan } from '@/lib/backend';
import { enter } from '@/lib/enter';
import { mainItem, untilWords, whenWords } from '@/lib/exchange-words';
import { showMoney } from '@/lib/money';
import { useExchangeStep } from '@/lib/queries';

import type { LoanProps } from './loan-parts';

type Decision = NonNullable<Loan['decision']>;
type DecidedProps = LoanProps & { decision: Decision };
const exchanges = () => enter('/exchanges');

/** What both read first. The amount that is still to be paid comes before the decision itself. */
function headingOf({ exchange, loan, decision }: DecidedProps): { title: string; text: string } {
  const { is_owner: isLender, other } = exchange;
  const { charge } = loan;
  const name = other.preferred_name;
  const amount = showMoney(decision.cents);
  if (charge?.state === 'open') {
    const open = showMoney(charge.cents);
    return isLender
      ? {
          title: `We could not collect the ${open}`,
          text: `The card hold ended, and the card of ${name} refused two times.`,
        }
      : {
          title: `Your card refused ${open}`,
          text: 'We tried two times. We do not try again.',
        };
  }
  if (charge?.state === 'waiting' && !isLender) {
    const when = charge.at ? ` ${whenWords(charge.at)}` : '';
    return {
      title: `We plan to charge ${showMoney(charge.cents)}`,
      text: `We charge your card${when}. The card hold had ended before the decision.`,
    };
  }
  if (decision.cents === 0) {
    return {
      title: 'Our decision: nothing is charged',
      text: 'A person compared the photos and read both answers.',
    };
  }
  return decision.by_both
    ? { title: `You agreed on ${amount}`, text: 'Thank you for finding a solution together.' }
    : {
        title: `Our decision: ${amount}`,
        text: 'A person compared the photos and read both answers.',
      };
}

/** Figma 10.50, 10.51 and 10.52 for the borrower, 11.33 and 11.34 for the lender. */
export function DecidedLoan(props: DecidedProps) {
  const { exchange, loan, decision } = props;
  const { id, is_owner: isLender, other, review } = exchange;
  const { charge } = loan;
  const [asks, setAsks] = useState(false);
  const name = other.preferred_name;
  const item = mainItem(exchange);
  const isOpen = charge?.state === 'open';
  const isPlanned = charge?.state === 'waiting' && !isLender;
  return (
    <Screen
      onClose={exchanges}
      footer={
        <>
          {isOpen && !isLender ? (
            <Button
              label="Pay with another card"
              onPress={() => router.push(`/exchanges/pay?id=${id}`)}
            />
          ) : (
            <Button label="I understand" onPress={exchanges} />
          )}
          {decision.can_ask && (
            <Button
              look="secondary"
              label={isPlanned ? 'I do not agree' : 'Ask for one more review'}
              onPress={() => setAsks(true)}
            />
          )}
        </>
      }
    >
      <Heading {...headingOf(props)} />
      {item && <ItemSummary item={item} text={`Loan D-${String(exchange.number)}`} />}
      <Amounts {...props} />
      {decision.words !== '' && (
        <Card tinted>
          <AppText kind="label">The reason</AppText>
          <AppText>{decision.words}</AppText>
        </Card>
      )}
      {isPlanned && decision.can_ask && (
        <InfoRow
          icon="clock"
          title="You have 48 hours to object"
          text="Then another person looks at it before anything is charged."
        />
      )}
      {isOpen && !isLender && (
        <>
          <InfoRow icon="lock" title="Buying and borrowing wait" text="Until the amount is paid." />
          <InfoRow
            icon="checkCircle"
            title="What still works"
            text="Returning items, giving away, and swapping without cash."
          />
        </>
      )}
      {isOpen && isLender && (
        <>
          <InfoRow
            icon="info"
            title="BARTR does not pay this amount"
            text="We told you before the loan that payment is not guaranteed. We are sorry."
          />
          <InfoRow
            icon="lock"
            title={`${name} cannot buy or borrow`}
            text="Until the amount is paid. Then we send it to you."
          />
        </>
      )}
      {decision.is_open ? (
        <Banner
          tone="info"
          title="One more review is open"
          text="Another person looks at it. You both receive the result, and nothing is charged before it."
        />
      ) : (
        decision.can_ask &&
        !isPlanned && (
          <InfoRow
            icon="user"
            title="You can ask for one more review"
            text={`${capitalUntil(decision.review_until)}. Another person looks at it.`}
          />
        )
      )}
      <View>
        <LinkRow
          icon="info"
          title="Loan record"
          onPress={() => router.push(`/exchanges/record?id=${id}`)}
        />
        {review.can_write && (
          <LinkRow
            icon="star"
            title={`Review ${name}`}
            onPress={() => router.push(`/exchanges/rate?id=${id}`)}
          />
        )}
        <LinkRow
          icon="help"
          title="Contact our team"
          onPress={() => router.push('/help/contact')}
        />
      </View>
      <AskReview exchange={exchange} visible={asks} onClose={() => setAsks(false)} />
    </Screen>
  );
}

const capitalUntil = (moment: string) => untilWords(moment).replace(/^b/, 'B');

function Amounts({ exchange, loan, decision }: DecidedProps) {
  const { is_owner: isLender } = exchange;
  const { charge } = loan;
  const amount = showMoney(decision.cents);
  if (isLender) {
    return (
      <View>
        <PriceRow
          label="Rental price"
          note="Added to your earnings"
          amount={showMoney(loan.rental_cents)}
        />
        {decision.cents > 0 && (
          <PriceRow
            label="For the damage or loss"
            note={
              charge && charge.state !== 'charged'
                ? 'You receive it after it is paid'
                : decision.is_open || decision.can_ask
                  ? 'You receive it after the time for a review'
                  : 'Added to your earnings'
            }
            amount={amount}
          />
        )}
      </View>
    );
  }
  return (
    <View>
      {decision.cents > 0 && (
        <PriceRow
          label={charge ? 'From your card' : 'Taken from the card hold'}
          note={charge?.state === 'charged' ? 'It was paid' : undefined}
          amount={amount}
        />
      )}
      <PriceRow
        hold
        label="Not charged"
        note={charge ? 'The card hold has ended' : 'The rest of the card hold ends'}
        amount={showMoney(loan.value_cents - decision.cents)}
      />
      <AppText kind="bodySm" color="textSecondary">
        {`Decided ${whenWords(decision.decided_at)}`}
      </AppText>
    </View>
  );
}

type AskProps = { exchange: Exchange; visible: boolean; onClose: () => void };
function AskReview({ exchange: { id }, visible, onClose }: AskProps) {
  const [words, setWords] = useState('');
  const ask = useExchangeStep(() => askReview(id, words));
  return (
    <Sheet
      visible={visible}
      title="Ask for one more review"
      text="Another person looks at the photos and at all answers. Each of you can ask once."
      onClose={onClose}
    >
      <TextField
        multiline
        label="What should we look at again?"
        maxLength={2000}
        value={words}
        onChangeText={setWords}
      />
      <ProblemBanner problem={ask.error} />
      <Button
        label="Send to our team"
        disabled={words.trim() === ''}
        loading={ask.isPending}
        onPress={() => ask.mutate(undefined, { onSuccess: onClose })}
      />
    </Sheet>
  );
}
