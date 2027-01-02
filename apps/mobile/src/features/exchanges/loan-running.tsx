import { router } from 'expo-router';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ExchangeGate } from '@/components/exchange-gate';
import { ExchangeMessage } from '@/components/exchange-message';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { ItemSummary } from '@/components/item-sides';
import { LinkRow } from '@/components/list-row';
import { PersonRow } from '@/components/person-row';
import { ProblemRow } from '@/components/problem-row';
import { Screen } from '@/components/screen';
import { Timeline } from '@/components/timeline';
import type { Case } from '@/lib/backend';
import {
  inSentence,
  mainItem,
  momentWords,
  untilTime,
  untilWords,
  whenWords,
} from '@/lib/exchange-words';
import { goBack } from '@/lib/go-back';
import { backIn, daysLeft, isNewLoan, overdueWords } from '@/lib/loan-words';
import { showMoney } from '@/lib/money';
import { addToCalendar } from '@/lib/share-meetup';

import { LoanPhotosLink } from './loan-photos';
import { NewHoldCard, nextForReturn, returnEntry, returnPlanWords } from './loan-parts';
import type { LoanProps } from './loan-parts';

/** Figma 10.20, 10.21, 10.27 and 10.53 for the borrower, 11.11 and 11.20 for the lender. */
export function RunningLoan(props: LoanProps) {
  return props.exchange.is_owner ? <LentOut {...props} /> : <Borrowed {...props} />;
}

function Borrowed({ exchange, loan }: LoanProps) {
  const { id, other, plan, idea, me } = exchange;
  const { return_by, is_overdue, lender_was_absent: wasAbsent, picked_up_at } = loan;
  const name = other.preferred_name;
  const item = mainItem(exchange);
  const title = item?.title ?? 'the item';
  const value = showMoney(loan.value_cents);
  const next = nextForReturn(exchange, wasAbsent ? 'Suggest a new time' : 'Start the return');
  const isNew = isNewLoan(loan);
  return (
    <Screen
      title="Borrowed"
      onBack={goBack}
      footer={<Button label={next.label} onPress={() => router.push(next.place)} />}
    >
      {wasAbsent ? (
        <Heading
          title="You did everything right"
          text="We recorded that you were there on time. Your loan is not overdue."
        />
      ) : is_overdue ? (
        <Heading
          title={overdueWords(return_by)}
          text="Please return it today. There is no late fee. After 24 hours we open a missing item case."
        />
      ) : (
        isNew && (
          <Heading
            done="check"
            title="The loan has started"
            text={`Please return it by ${whenWords(return_by).replace(/^on /, '')}. We will remind you before.`}
          />
        )
      )}
      <NewHoldCard exchange={exchange} loan={loan} />
      {me.missed && !plan && !idea && (
        <Banner
          tone="warning"
          title={`${name} waited for you`}
          text="Please suggest a new time for the return."
        />
      )}
      {!is_overdue && !wasAbsent && !isNew && (
        <Card tinted>
          <AppText kind="titleMd" heading>
            {daysLeft(return_by)}
          </AppText>
          <AppText>{`Return it by ${inSentence(return_by)}`}</AppText>
        </Card>
      )}
      {item && <ItemSummary item={item} text={`From ${name}`} />}
      {wasAbsent ? (
        <>
          <InfoRow
            icon="camera"
            title="Your photos are saved"
            text="They show the item on that day."
          />
          <InfoRow
            icon="lock"
            title="Your card hold does not change"
            text={`Keep the item safe until you meet ${name}.`}
          />
        </>
      ) : is_overdue ? (
        <>
          <InfoRow icon="clock" title="Overdue since" text={momentWords(return_by)} />
          <InfoRow
            icon="alert"
            title="Missing item case opens"
            text={momentWords(dayAfter(return_by))}
          />
          <InfoRow
            icon="lock"
            title={`Card hold of ${value}`}
            text="It stays until the return is accepted"
          />
        </>
      ) : (
        <Timeline
          steps={[
            { title: 'Picked up', text: momentWords(picked_up_at ?? ''), state: 'done' },
            {
              title: isNew ? 'You paid at the pickup' : 'The loan has started',
              text: `You paid ${showMoney(loan.total_cents)}. ${value} is a card hold`,
              state: 'done',
            },
            {
              title: 'Return it',
              text: returnPlanWords(exchange) ?? untilTime(return_by),
              state: 'now',
            },
            {
              title: `Your ${value} card hold ends`,
              text: `When ${name} accepts the return`,
              state: 'next',
            },
          ]}
        />
      )}
      <PersonRow person={other} />
      <ExchangeMessage exchange={exchange} />
      {!is_overdue && !wasAbsent && (
        <LinkRow
          icon="calendar"
          title="Add the return to my calendar"
          onPress={() =>
            void addToCalendar(returnEntry(exchange, loan), name, `Return “${title}” to ${name}`)
          }
        />
      )}
      {!is_overdue && !wasAbsent && !plan && !idea && (
        <LinkRow
          icon="refresh"
          title="Return it early"
          onPress={() => router.push(`/exchanges/early?id=${id}`)}
        />
      )}
      <LoanPhotosLink exchange={exchange} />
      <LinkRow
        icon="alert"
        title="Report damage or loss"
        onPress={() => router.push(`/exchanges/loss?id=${id}`)}
      />
      <ProblemRow exchange={id} />
    </Screen>
  );
}

const dayAfter = (moment: string) =>
  new Date(new Date(moment).getTime() + 24 * 3_600_000).toISOString();

function LentOut({ exchange, loan }: LoanProps) {
  const { id, other, them, plan, idea } = exchange;
  const { return_by, is_overdue, picked_up_at } = loan;
  const name = other.preferred_name;
  const item = mainItem(exchange);
  const title = item?.title ?? 'item';
  const value = showMoney(loan.value_cents);
  const next = nextForReturn(exchange, 'Plan the return');
  return (
    <Screen
      title="Lent out"
      onBack={goBack}
      footer={<Button label={next.label} onPress={() => router.push(next.place)} />}
    >
      {is_overdue ? (
        <Heading
          title={`“${title}” is ${overdueWords(return_by)}`}
          text={`We reminded ${name}. We understand that this is worrying.`}
        />
      ) : (
        <Heading title={backIn(return_by)} text={untilTime(return_by)} />
      )}
      {them?.missed && !plan && !idea && (
        <Banner
          tone="info"
          title={`${name} did not arrive`}
          text="You did nothing wrong. Please suggest a new time, or write a message."
        />
      )}
      {loan.lender_was_absent && (
        <Banner
          tone="warning"
          title={`${name} waited for you`}
          text="Please suggest a new time for the return. The item is not overdue."
        />
      )}
      {item && <ItemSummary item={item} text={`With ${name}`} />}
      {is_overdue ? (
        <>
          <InfoRow
            icon="chat"
            title="Most late returns have a simple reason"
            text="A friendly message is often the fastest solution."
          />
          <InfoRow
            icon="clock"
            title="After 24 hours"
            text="We open a missing item case, and our team helps you."
          />
          <InfoRow icon="lock" title={`A ${value} card hold is active`} />
        </>
      ) : (
        <Timeline
          steps={[
            { title: 'Picked up', text: momentWords(picked_up_at ?? ''), state: 'done' },
            {
              title: `${name} is using your item`,
              text: `A ${value} card hold is active`,
              state: plan ? 'done' : 'now',
            },
            {
              title: 'Meet for the return',
              text: returnPlanWords(exchange) ?? untilTime(return_by),
              state: plan ? 'now' : 'next',
            },
            {
              title: 'You check it',
              text: 'Accept it at once, or inspect it for 48 hours',
              state: 'next',
            },
          ]}
        />
      )}
      <PersonRow person={other} />
      <ExchangeMessage
        exchange={exchange}
        title={is_overdue ? 'Send a friendly reminder' : undefined}
      />
      <LoanPhotosLink exchange={exchange} />
      <ProblemRow title={is_overdue ? 'Ask our team for help' : undefined} exchange={id} />
    </Screen>
  );
}

/** Figma 10.49 and 11.32. Also after the borrower said that the item was lost or stolen. */
export function MissingLoan({ exchange, loan, claim }: LoanProps & { claim: Case }) {
  const { id, other, is_owner: isLender } = exchange;
  const name = other.preferred_name;
  const item = mainItem(exchange);
  const title = item?.title ?? 'The item';
  const value = showMoney(loan.value_cents);
  const isLate = claim.reason === 'missing';
  const next = nextForReturn(exchange, isLender ? 'Plan the return' : 'I can return it now');
  const isWaiting = claim.answered_at === null;
  return (
    <Screen
      title="Missing item"
      onBack={goBack}
      footer={<Button label={next.label} onPress={() => router.push(next.place)} />}
    >
      {isLate ? (
        <Heading
          title={
            isLender
              ? 'We opened a missing item case'
              : `“${title}” is ${overdueWords(loan.return_by)}`
          }
          text={
            isLender ? `The ${value} card hold stays active.` : 'We opened a missing item case.'
          }
        />
      ) : (
        <Heading
          title={isLender ? `${name} cannot return the item` : 'Thank you for telling us'}
          text="Nothing is taken before a person has decided."
        />
      )}
      <NewHoldCard exchange={exchange} loan={loan} />
      {item && <ItemSummary item={item} text={`The case number is ${claim.number}`} />}
      {claim.can_answer && (
        <>
          <AppText kind="titleSm" heading>
            {isLender ? 'What is your view?' : 'What happened?'}
          </AppText>
          <AppText color="textSecondary">
            {`Please answer ${untilWords(claim.answer_by)}. Then a person decides.`}
          </AppText>
          {isLender ? (
            <LinkRow
              icon="edit"
              title="Write my answer"
              onPress={() => router.push(`/cases/${claim.id}`)}
            />
          ) : (
            <>
              <LinkRow
                icon="search"
                title="It is lost or damaged"
                onPress={() => router.push(`/cases/${claim.id}?start=lost`)}
              />
              <LinkRow
                icon="checkCircle"
                title="I already returned it"
                onPress={() => router.push(`/cases/${claim.id}?start=returned`)}
              />
            </>
          )}
        </>
      )}
      <Timeline
        steps={[
          {
            title: isLate ? 'The case was opened' : isLender ? `${name} told us` : 'You told us',
            text: momentWords(claim.created_at),
            state: 'done',
          },
          {
            title: claim.is_mine ? `${name} can answer` : 'You can answer',
            text: isWaiting ? untilTime(claim.answer_by) : momentWords(claim.answered_at ?? ''),
            state: isWaiting ? 'now' : 'done',
          },
          {
            title: 'A person in our team decides',
            text: 'We aim for 12 hours. If the item comes back before, the case is closed.',
            state: isWaiting ? 'next' : 'now',
          },
        ]}
      />
      <PersonRow person={other} />
      <ExchangeMessage exchange={exchange} />
      <LoanPhotosLink exchange={exchange} />
      <LinkRow
        icon="flag"
        title="View the report"
        onPress={() => router.push(`/cases/${claim.id}`)}
      />
      <ProblemRow title={isLender ? 'Ask our team for help' : 'Contact our team'} exchange={id} />
    </Screen>
  );
}

/** Figma 10.33. */
export function EarlyScreen({ id }: { id: string }) {
  return (
    <ExchangeGate open id={id} title="Return it early">
      {(exchange) => (
        <Screen
          title="Return it early"
          onBack={goBack}
          footer={
            <>
              <Button
                label="Suggest an early return"
                onPress={() => router.replace(`/exchanges/place?id=${id}`)}
              />
              <Button look="quiet" label="Keep the original date" onPress={goBack} />
            </>
          }
        >
          <Heading
            title="Would you like to return it early?"
            text={`You suggest a place and a time, and ${exchange.other.preferred_name} agrees.`}
          />
          <InfoRow
            icon="lock"
            title="Your card hold also ends earlier"
            text={`When ${exchange.other.preferred_name} accepts the return`}
          />
          {exchange.loan && (
            <InfoRow
              icon="card"
              title={`The ${showMoney(exchange.loan.total_cents)} is not refunded`}
              text="Unless the item was not as described"
            />
          )}
        </Screen>
      )}
    </ExchangeGate>
  );
}
