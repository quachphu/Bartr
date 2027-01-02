import { router } from 'expo-router';
import { useState } from 'react';

import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { ExchangeMessage } from '@/components/exchange-message';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { ItemSummary } from '@/components/item-sides';
import { LinkRow } from '@/components/list-row';
import { PersonRow } from '@/components/person-row';
import { ProblemBanner } from '@/components/problem-banner';
import { ProblemRow } from '@/components/problem-row';
import { Screen } from '@/components/screen';
import { Timeline } from '@/components/timeline';
import { finishReturn } from '@/lib/backend';
import { enter } from '@/lib/enter';
import { inSentence, mainItem, momentWords, untilTime } from '@/lib/exchange-words';
import { goBack } from '@/lib/go-back';
import { showMoney } from '@/lib/money';
import { useExchangeStep } from '@/lib/queries';

import { BeforeAndNow, LoanPhotosLink } from './loan-photos';
import { NewHoldCard, type LoanProps } from './loan-parts';

const exchanges = () => enter('/exchanges');

/** Figma 11.12, 11.30 and 11.31: the lender has the item again. */
export function InspectLoan({ exchange, loan }: LoanProps) {
  const { id, other } = exchange;
  const [asks, setAsks] = useState(false);
  const finish = useExchangeStep((accept: boolean) => finishReturn(id, accept));
  const until = loan.inspect_until ?? loan.returned_at ?? '';
  const item = mainItem(exchange);
  const isLater = loan.inspects;
  return (
    <Screen
      title="Check the return"
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={finish.error} />
          <Button
            label="Accept and complete"
            disabled={finish.isPending}
            onPress={() => setAsks(true)}
          />
          {!isLater && (
            <Button
              look="secondary"
              label="Inspect later"
              loading={finish.isPending && finish.variables === false}
              onPress={() => finish.mutate(false)}
            />
          )}
          <Button
            look="quiet"
            label="Report damage"
            onPress={() => router.push(`/exchanges/damage?id=${id}`)}
          />
        </>
      }
    >
      <Heading
        title={
          isLater ? 'You have 48 hours to inspect the item' : 'Is the item in the same condition?'
        }
        text={
          isLater
            ? `${untilTime(until)}. The card hold stays active.`
            : 'Please compare it with the photos from the pickup.'
        }
      />
      {item && <ItemSummary item={item} text={`Back from ${other.preferred_name}`} />}
      <BeforeAndNow exchange={exchange} />
      {isLater ? (
        <InfoRow icon="clock" title="No report" text="The loan is completed by itself." />
      ) : (
        <Banner
          tone="info"
          title="Not sure? Choose “Inspect later”"
          text={`The card hold stays for 48 hours, until ${inSentence(until)}, and you can report damage.`}
        />
      )}
      <ExchangeMessage exchange={exchange} />
      <ProblemRow exchange={id} />
      <ConfirmDialog
        visible={asks}
        title="Is everything in order?"
        text="The card hold ends now. After this, you cannot report damage."
        confirm="Accept and complete"
        cancel="Go back"
        loading={finish.isPending}
        onCancel={() => setAsks(false)}
        onConfirm={() => finish.mutate(true, { onError: () => setAsks(false) })}
      />
    </Screen>
  );
}

/** Figma 10.24 and 10.46: the borrower waits for the lender. */
export function ReturnedLoan({ exchange, loan }: LoanProps) {
  const { other, id } = exchange;
  const name = other.preferred_name;
  const item = mainItem(exchange);
  const value = showMoney(loan.value_cents);
  const until = loan.inspect_until ?? loan.returned_at ?? '';
  return (
    <Screen onClose={exchanges} footer={<Button label="Go to my exchanges" onPress={exchanges} />}>
      <Heading
        done={loan.inspects ? 'clock' : 'check'}
        title={loan.inspects ? `${name} chose “Inspect later”` : 'The item has been returned'}
        text={
          loan.inspects
            ? 'Your card hold stays active until the inspection ends.'
            : `${name} now chooses “Accept and complete” or “Inspect later”.`
        }
      />
      <NewHoldCard exchange={exchange} loan={loan} />
      {item && <ItemSummary item={item} text={`Back with ${name}`} />}
      <Timeline
        steps={[
          {
            title: 'Returned with a code',
            text: momentWords(loan.returned_at ?? ''),
            state: 'done',
          },
          { title: `${name} looks at the item`, text: untilTime(until), state: 'now' },
          {
            title: `Your ${value} card hold ends`,
            text: 'Without a report, this happens by itself',
            state: 'next',
          },
        ]}
      />
      <InfoRow
        icon="info"
        title={`What happens if ${name} reports damage?`}
        text="You see the photos and have 24 hours to answer. Nothing is taken before a person has decided, or you agreed."
      />
      <PersonRow person={other} />
      <ExchangeMessage exchange={exchange} />
      <LoanPhotosLink exchange={exchange} />
      <ProblemRow exchange={id} />
    </Screen>
  );
}

/** Figma 10.47 and 11.13. */
export function CompleteLoan({ exchange, loan }: LoanProps) {
  const { id, is_owner: isLender, other, review } = exchange;
  const name = other.preferred_name;
  const item = mainItem(exchange);
  const value = showMoney(loan.value_cents);
  const earned =
    loan.rental_cents > 0 ? ` Your ${showMoney(loan.rental_cents)} is added to your earnings.` : '';
  return (
    <Screen
      onClose={exchanges}
      footer={
        <>
          {review.can_write && (
            <Button
              label={`Review ${name}`}
              onPress={() => router.push(`/exchanges/rate?id=${id}`)}
            />
          )}
          <Button
            look={review.can_write ? 'quiet' : 'primary'}
            label="Go to my exchanges"
            onPress={exchanges}
          />
        </>
      }
    >
      <Heading
        done="check"
        title={isLender ? 'Your item has been returned' : 'Your loan is complete'}
        text={
          isLender
            ? `The card hold ends now.${earned}`
            : `The return is accepted. Your ${value} card hold ends now. Your bank may show it a few days longer.`
        }
      />
      {item && (
        <ItemSummary
          item={item}
          text={isLender ? `Borrowed by ${name}` : `Borrowed from ${name}`}
        />
      )}
      <LinkRow
        icon="info"
        title="Loan record"
        onPress={() => router.push(`/exchanges/record?id=${id}`)}
      />
      {isLender && loan.rental_cents > 0 && (
        <LinkRow icon="card" title="View my earnings" onPress={() => router.push('/payments')} />
      )}
      <ProblemRow title="Get help with this loan" exchange={id} />
    </Screen>
  );
}
