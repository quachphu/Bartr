import { router } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ExchangeGate } from '@/components/exchange-gate';
import { Heading } from '@/components/heading';
import { OptionCard } from '@/components/option-card';
import { PlanRows } from '@/components/plan-rows';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { StepProgress } from '@/components/step-progress';
import { TextField } from '@/components/text-field';
import { suggestPlan, type Exchange, type PlanChoices } from '@/lib/backend';
import { finishAt } from '@/lib/enter';
import { clockWords, dayChoices, parseTime, timeChoices, untilWords } from '@/lib/exchange-words';
import { goBack } from '@/lib/go-back';
import { weekWords } from '@/lib/item-words';
import { meetWindow } from '@/lib/loan-words';
import { useExchangeStep, usePlanChoices } from '@/lib/queries';

/** The answers so far. They travel in the address, so Back always shows the step before. */
export type PlanAnswers = { id: string; place?: string; day?: string; at?: string };

const pages = {
  day: '/exchanges/day',
  time: '/exchanges/time',
  review: '/exchanges/review',
} as const;
const addressOf = (step: keyof typeof pages, { id, place = '', day = '', at = '' }: PlanAnswers) =>
  `${pages[step]}?${new URLSearchParams({ id, place, day, at }).toString()}` as const;

type StepProps = {
  answers: PlanAnswers;
  children: (exchange: Exchange, choices: PlanChoices) => React.ReactNode;
};
function PlanStep({ answers: { id }, children }: StepProps) {
  const choices = usePlanChoices(id);
  return (
    <ExchangeGate open id={id} title="Meetup">
      {(exchange) => (
        <QueryGate query={choices} title="Meetup">
          {(data) => children(exchange, data)}
        </QueryGate>
      )}
    </ExchangeGate>
  );
}
const titleOf = ({ other }: Exchange) => `Meet ${other.preferred_name}`;

/** Figma 7.01. */
export function PlaceScreen({ answers }: { answers: PlanAnswers }) {
  return (
    <PlanStep answers={answers}>
      {(exchange, { places }) => <Places {...{ answers, exchange, places }} />}
    </PlanStep>
  );
}

type PlacesProps = Pick<PlanChoices, 'places'> & { answers: PlanAnswers; exchange: Exchange };
function Places({ answers, exchange, places }: PlacesProps) {
  const now = exchange.idea ?? exchange.plan;
  const [place, setPlace] = useState(answers.place ?? now?.place.id ?? '');
  const next = { ...answers, place };
  return (
    <Screen
      title={titleOf(exchange)}
      onBack={goBack}
      footer={
        <Button
          label="Continue"
          disabled={!places.some(({ id }) => id === place)}
          onPress={() => router.push(addressOf(answers.at ? 'review' : 'day', next))}
        />
      }
    >
      <StepProgress step={1} of={4} />
      <Heading title="Where would you like to meet?" />
      {places.map(({ id, name, note }) => (
        <OptionCard
          key={id}
          single
          title={name}
          text={note || undefined}
          icon="pin"
          selected={id === place}
          onPress={() => setPlace(id)}
        />
      ))}
      <AppText kind="bodySm" color="textSecondary">
        Only public places on campus are in this list.
      </AppText>
    </Screen>
  );
}

/** Figma 7.03. A meetup is possible for a few days only, so a list is shorter than a calendar. */
export function DayScreen({ answers }: { answers: PlanAnswers }) {
  return (
    <PlanStep answers={answers}>
      {(exchange, { gift_days }) => (
        <Days answers={answers} exchange={exchange} giftDays={gift_days} />
      )}
    </PlanStep>
  );
}

type DaysProps = { answers: PlanAnswers; exchange: Exchange; giftDays: readonly string[] | null };
function Days({ answers, exchange, giftDays }: DaysProps) {
  const [limits] = useState(() => meetWindow(exchange));
  const [days] = useState(() => dayChoices(limits.before, undefined, limits.firstDay));
  const [day, setDay] = useState(answers.day || (days.length === 1 ? (days[0]?.day ?? '') : ''));
  const { loan } = exchange;
  return (
    <Screen
      title={titleOf(exchange)}
      onBack={goBack}
      footer={
        <Button
          label="Continue"
          disabled={!days.some((one) => one.day === day)}
          onPress={() => router.push(addressOf('time', { ...answers, day, at: '' }))}
        />
      }
    >
      <StepProgress step={2} of={4} />
      <Heading title="Which day suits you?" />
      {days.map((one) => (
        <OptionCard
          key={one.day}
          single
          title={one.label}
          text={giftDays?.includes(one.weekday) ? 'A day that the owner suggested' : undefined}
          icon="calendar"
          selected={one.day === day}
          onPress={() => setDay(one.day)}
        />
      ))}
      <Banner
        tone="info"
        title={`Meet ${untilWords(limits.before)}`}
        text={
          loan?.picked_up_at
            ? 'The return time of the loan does not change.'
            : loan
              ? 'The pickup is on the first day of the loan. Without it, the loan ends.'
              : giftDays && giftDays.length > 0
                ? `The owner can usually meet on ${weekWords(giftDays)}.`
                : 'After that, the exchange ends and all items remain with their owners.'
        }
      />
    </Screen>
  );
}

/** Figma 7.04 and 7.05. */
export function TimeScreen({ answers }: { answers: PlanAnswers }) {
  return (
    <PlanStep answers={answers}>
      {(exchange, choices) => <Times answers={answers} exchange={exchange} choices={choices} />}
    </PlanStep>
  );
}

type TimesProps = { answers: PlanAnswers; exchange: Exchange; choices: PlanChoices };
function Times({ answers, exchange, choices }: TimesProps) {
  const { day = '' } = answers;
  const [{ before }] = useState(() => meetWindow(exchange));
  const [times] = useState(() => timeChoices(day, choices, before));
  const [at, setAt] = useState('');
  const [asks, setAsks] = useState(false);
  const [typed, setTyped] = useState('');
  const [isWrong, setWrong] = useState(false);
  const next = (moment: string) => router.push(addressOf('review', { ...answers, at: moment }));
  const useTyped = () => {
    const moment = parseTime(typed, day);
    const isPossible =
      moment !== null && new Date(moment) > new Date() && new Date(moment) <= new Date(before);
    setWrong(!isPossible);
    if (!isPossible) return;
    setAsks(false);
    next(moment);
  };
  return (
    <Screen
      title={titleOf(exchange)}
      onBack={goBack}
      footer={
        <>
          <Button label="Continue" disabled={at === ''} onPress={() => next(at)} />
          <Button look="quiet" label="Suggest another time" onPress={() => setAsks(true)} />
        </>
      }
    >
      <StepProgress step={3} of={4} />
      <Heading title="Which time suits you?" text="We mark the times that suit both of you." />
      {times.map((time) => (
        <OptionCard
          key={time.at}
          single
          title={time.label}
          text={time.hint || undefined}
          icon="clock"
          selected={time.at === at}
          onPress={() => setAt(time.at)}
        />
      ))}
      {times.length === 0 && (
        <Banner
          tone="info"
          title="No usual time is left on this day"
          text="Please go back and choose another day, or suggest another time."
        />
      )}
      <Sheet visible={asks} title="Another time" onClose={() => setAsks(false)}>
        <TextField
          label="Time"
          placeholder="For example: 4:15 PM"
          value={typed}
          onChangeText={(text) => {
            setWrong(false);
            setTyped(text);
          }}
          problem={
            isWrong ? 'Please enter a later time, with AM or PM. For example: 4:15 PM' : undefined
          }
        />
        <AppText kind="bodySm" color="textSecondary">
          {`${exchange.other.preferred_name} must agree. We recommend a time during the day.`}
        </AppText>
        <Button label="Use this time" disabled={typed.trim() === ''} onPress={useTyped} />
      </Sheet>
    </Screen>
  );
}

/** Figma 7.06. */
export function ReviewPlanScreen({ answers }: { answers: PlanAnswers }) {
  return (
    <PlanStep answers={answers}>
      {(exchange, { places }) => <ReviewPlan {...{ answers, exchange, places }} />}
    </PlanStep>
  );
}

function ReviewPlan({ answers, exchange, places }: PlacesProps) {
  const { id, at = '' } = answers;
  const [sign, setSign] = useState(exchange.me.sign);
  const [note, setNote] = useState('');
  const name = exchange.other.preferred_name;
  const place = places.find((one) => one.id === answers.place);
  const send = useExchangeStep(() =>
    suggestPlan(id, { place: place?.id ?? '', startsAt: at, sign: sign.trim(), note: note.trim() }),
  );
  return (
    <Screen
      title={titleOf(exchange)}
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={send.error} />
          <Button
            label={`Send to ${name}`}
            loading={send.isPending}
            disabled={!place || at === ''}
            onPress={() =>
              send.mutate(undefined, { onSuccess: () => finishAt(`/exchanges/meetup?id=${id}`) })
            }
          />
        </>
      }
    >
      <StepProgress step={4} of={4} />
      <Heading title="Please review your plan" />
      {place && at !== '' && (
        <Card>
          <PlanRows plan={{ place, starts_at: at }} />
          <Button
            small
            look="secondary"
            label="Change the place"
            onPress={() =>
              router.push(
                `/exchanges/place?${new URLSearchParams({ id, place: place.id, day: answers.day ?? '', at }).toString()}`,
              )
            }
          />
          <Button
            small
            look="secondary"
            label="Change the day or the time"
            onPress={() => router.push(addressOf('day', answers))}
          />
        </Card>
      )}
      <TextField
        label={`How can ${name} recognize you? (optional)`}
        placeholder="For example: I will wear a green sweater"
        maxLength={100}
        value={sign}
        onChangeText={setSign}
      />
      <TextField
        multiline
        label={`Message to ${name} (optional)`}
        placeholder="For example: my class ends at 3:15"
        maxLength={200}
        value={note}
        onChangeText={setNote}
      />
      <AppText kind="bodySm" color="textSecondary">
        {at && `${name} sees this plan: ${clockWords(at)}, the place and your message.`}
      </AppText>
    </Screen>
  );
}
