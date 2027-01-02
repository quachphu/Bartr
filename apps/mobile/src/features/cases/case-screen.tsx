import { router } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { CasePhotos } from '@/components/case-photos';
import { EmptyState } from '@/components/empty-state';
import { Heading } from '@/components/heading';
import { ItemSummary } from '@/components/item-sides';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { Timeline, type TimelineStep } from '@/components/timeline';
import { answerCase, codeOf, type Case } from '@/lib/backend';
import { aboutWords } from '@/lib/case-words';
import { answerTime } from '@/lib/contact';
import { momentWords, untilWords } from '@/lib/exchange-words';
import { goBack } from '@/lib/go-back';
import { useCase, useCaseAction } from '@/lib/queries';

/** Figma 17.11, 17.17, 17.20, 17.33, 17.34, 16.40 and 18.06. */
type CaseScreenProps = { id: string; start?: string };
export function CaseScreen({ id, start = '' }: CaseScreenProps) {
  const one = useCase(id);
  if (one.error && codeOf(one.error) === 'not_found') {
    return (
      <Screen onBack={goBack}>
        <EmptyState
          icon="flag"
          title="We could not find this report"
          text="All of your reports are in one list."
          action="Go to my reports"
          onAction={() => router.replace('/cases')}
        />
      </Screen>
    );
  }
  return (
    <QueryGate query={one}>
      {(data) =>
        data.can_answer ? (
          <Respond one={data} start={starts[start] ?? ''} />
        ) : (
          <CasePage one={data} />
        )
      }
    </QueryGate>
  );
}

function headingOf(one: Case): { title: string; text: string } {
  const { kind, number, state, outcome, answered_at } = one;
  if (state === 'closed') return { title: 'Our review is complete', text: outcome ?? '' };
  const answer = `You will find our answer on this page, ${answerTime}.`;
  const reference = `Your reference number is ${number}.`;
  switch (kind) {
    case 'problem':
      return answered_at
        ? { title: 'Thank you. We have heard both sides', text: answer }
        : { title: 'We are reviewing your report', text: `${reference} ${answer}` };
    case 'loan':
      if (one.reason === 'broken') {
        return {
          title: 'Thank you for telling us early',
          text: 'The lender looks at the item at the return. Nothing is taken before a person has decided.',
        };
      }
      return answered_at
        ? {
            title: 'Thank you. We have heard both sides',
            text: 'A person in our team decides. We aim for 12 hours.',
          }
        : {
            title: 'We are reviewing your report',
            text: `${reference} Nothing is taken before a person has decided.`,
          };
    case 'report':
      return { title: 'We are reviewing your report', text: `${reference} ${answer}` };
    case 'image':
      return { title: 'We look at your request first', text: reference };
    case 'help':
      return { title: 'Thank you. We received your message', text: `${reference} ${answer}` };
    case 'data':
      return {
        title: 'Thank you. We received your request',
        text: `${reference} We confirm it within 10 business days and complete it within 45 days, usually much sooner.`,
      };
    case 'review':
      return {
        title: 'Thank you. We will review it again',
        text: `${reference} ${answer} Your open exchanges continue.`,
      };
  }
}

/** The first words of an answer, from the button that opened it. */
const starts: Record<string, string> = {
  lost: 'The item is lost or damaged. ',
  returned: 'I already returned the item. ',
};

/** What happened, from what the database saved. */
function stepsOf(one: Case): TimelineStep[] {
  const { kind, is_mine, other, asks_other, answered_at, closed_at, took_action } = one;
  const name = other?.preferred_name ?? 'The other student';
  const isOpen = closed_at === null;
  const steps: TimelineStep[] = [
    {
      title: is_mine ? 'You wrote to us' : `${name} wrote to us`,
      text: momentWords(one.created_at),
      state: 'done',
    },
  ];
  if (asks_other && (answered_at || isOpen)) {
    steps.push({
      title: answered_at ? (is_mine ? `${name} answered` : 'You answered') : `${name} can answer`,
      text: momentWords(answered_at ?? one.answer_by).replace(/^/, answered_at ? '' : 'Until '),
      state: answered_at ? 'done' : 'now',
    });
  }
  steps.push({
    title: isOpen
      ? kind === 'problem' || kind === 'loan'
        ? 'A member of our team decides'
        : 'A member of our team reads it'
      : took_action
        ? 'We took action'
        : 'We made a decision',
    text: isOpen ? 'You will find the answer here' : momentWords(closed_at),
    state: !isOpen ? 'done' : steps.at(-1)?.state === 'now' ? 'next' : 'now',
  });
  return steps;
}

function CasePage({ one }: { one: Case }) {
  const { id, number, kind, state, is_mine, words, answer, agrees, item, exchange_id } = one;
  const isOpen = state === 'open';
  const isLoan = kind === 'loan';
  const isProblem = kind === 'problem' || kind === 'report';
  return (
    <Screen
      title={number}
      onBack={goBack}
      footer={
        isOpen ? (
          exchange_id ? (
            <Button
              look="secondary"
              label={isLoan ? 'View the loan' : 'View the exchange record'}
              onPress={() =>
                isLoan
                  ? router.dismissTo(`/exchanges/${exchange_id}`)
                  : router.push(`/exchanges/record?id=${exchange_id}`)
              }
            />
          ) : (
            <Button label="Done" onPress={goBack} />
          )
        ) : (
          <>
            <Button label="Thank you" onPress={goBack} />
            <Button
              look="quiet"
              label="I still need help"
              onPress={() => router.push('/help/contact')}
            />
          </>
        )
      }
    >
      <Heading {...headingOf(one)} />
      {(kind === 'problem' || isLoan) && item && <ItemSummary item={item} />}
      <Timeline steps={stepsOf(one)} />
      <Card tinted>
        <AppText kind="label">{aboutWords(one)}</AppText>
        {words !== '' && <AppText>{words}</AppText>}
      </Card>
      {(answer || agrees) && (
        <Card tinted>
          <AppText kind="label">{is_mine ? 'The other view' : 'Your answer'}</AppText>
          <AppText>{answer || 'I agree with the report.'}</AppText>
        </Card>
      )}
      <CasePhotos id={id} canAdd={isOpen} />
      {!isOpen && isProblem && (
        <AppText kind="bodySm" color="textSecondary">
          To protect the privacy of everyone, we cannot share every detail.
        </AppText>
      )}
    </Screen>
  );
}

/** Figma 17.33: nothing is decided before both students were heard. */
function Respond({ one, start }: { one: Case; start: string }) {
  const { id, number, words, item, answer_by } = one;
  const [answer, setAnswer] = useState(start);
  const send = useCaseAction((agrees: boolean) => answerCase(id, answer, agrees));
  return (
    <Screen
      title={`Report ${number}`}
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={send.error} />
          <Button
            label="Send my answer"
            disabled={answer.trim() === ''}
            loading={send.isPending}
            onPress={() => send.mutate(false)}
          />
          <Button
            look="quiet"
            label="I agree with the report"
            disabled={send.isPending}
            onPress={() => send.mutate(true)}
          />
        </>
      }
    >
      <Heading
        title="Please tell us your view"
        text="Another student reported a problem. Nothing has been decided, and we listen to both of you."
      />
      {item && <ItemSummary item={item} />}
      <Card tinted>
        <AppText kind="label">{`What was reported: ${aboutWords(one)}`}</AppText>
        {words !== '' && <AppText>{words}</AppText>}
      </Card>
      <TextField
        multiline
        label="Your answer"
        maxLength={2000}
        value={answer}
        onChangeText={setAnswer}
      />
      <CasePhotos canAdd id={id} />
      <AppText kind="bodySm" color="textSecondary">
        {`Please answer ${untilWords(answer_by)}. Without an answer, we decide with the information that we have.`}
      </AppText>
    </Screen>
  );
}
