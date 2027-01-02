import { router } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { ExchangeMessage } from '@/components/exchange-message';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { LinkCard } from '@/components/link-card';
import { LinkRow } from '@/components/list-row';
import { PersonRow } from '@/components/person-row';
import { ProblemBanner } from '@/components/problem-banner';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { Timeline } from '@/components/timeline';
import { arrive, sayMissed, type Exchange, type Plan } from '@/lib/backend';
import { clockWords, meetStep, momentWords } from '@/lib/exchange-words';
import { goBack } from '@/lib/go-back';
import { useExchangeStep } from '@/lib/queries';
import { openMap } from '@/lib/share-meetup';
import { useSecondsUntil } from '@/lib/use-clock';

import { LateSheet } from './late-sheet';
import { SafetySheet } from './safety-sheet';

type Props = { exchange: Exchange; plan: Plan };
type Open = 'late' | 'safety' | 'find' | undefined;

/** The next page of each student, and the button that opens it. */
export function nextAtMeetup(exchange: Exchange) {
  const { id, kind, is_owner, loan } = exchange;
  const step = meetStep(exchange);
  // In a loan, one page has the photos and the look at the item.
  if (loan && (step === 'photos' || step === 'check')) {
    return { label: 'Take photos together', place: `/exchanges/photos?id=${id}` as const };
  }
  if (step === 'pay') {
    return { label: 'Continue to the card hold', place: `/exchanges/pay?id=${id}` as const };
  }
  if (step === 'photos') {
    return { label: 'Check both items', place: `/exchanges/photos?id=${id}` as const };
  }
  if (step === 'check') {
    return {
      label: kind === 'swap' ? 'Check both items' : 'Check the item',
      place: `/exchanges/inspect?id=${id}` as const,
    };
  }
  return is_owner
    ? { label: 'Show my code', place: `/exchanges/code?id=${id}` as const }
    : { label: 'Scan the code', place: `/exchanges/scan?id=${id}` as const };
}

const minutesOf = (seconds: number) => {
  const minutes = Math.ceil(seconds / 60);
  return `${String(minutes)} ${minutes === 1 ? 'minute' : 'minutes'}`;
};

/** Figma 8.03, 8.05 and 8.12, with the same pages for a swap and a gift. */
export function MeetupDay({ exchange, plan }: Props) {
  const { me, them } = exchange;
  const [open, setOpen] = useState<Open>();
  const close = () => setOpen(undefined);
  const page = { exchange, plan, onOpen: setOpen };
  return (
    <>
      {!me.arrived_at ? (
        <OnTheWay {...page} />
      ) : them?.arrived_at ? (
        <BothHere {...page} />
      ) : (
        <Waiting {...page} />
      )}
      <LateSheet exchange={exchange} visible={open === 'late'} onClose={close} />
      <SafetySheet exchange={exchange} plan={plan} visible={open === 'safety'} onClose={close} />
      <Sheet
        visible={open === 'find'}
        title={`Where is ${exchange.other.preferred_name}?`}
        text="Please look at the place again, and stay where other people are."
        onClose={close}
      >
        <InfoRow icon="pin" title={plan.place.name} text={plan.place.note || undefined} />
        {them?.sign && <InfoRow icon="user" title={them.sign} text="How to recognize them" />}
        <LinkRow
          icon="pin"
          title="View the map"
          onPress={() => void openMap(plan, exchange.campus)}
        />
        <Button look="secondary" label="Continue looking" onPress={close} />
      </Sheet>
    </>
  );
}

type PageProps = Props & { onOpen: (sheet: Open) => void };

const SafetyRow = ({ onOpen }: Pick<PageProps, 'onOpen'>) => (
  <LinkRow
    danger
    icon="shield"
    title="I do not feel comfortable"
    onPress={() => onOpen('safety')}
  />
);

function OnTheWay({ exchange, plan, onOpen }: PageProps) {
  const { id, other, them } = exchange;
  const name = other.preferred_name;
  const left = useSecondsUntil(new Date(plan.starts_at).getTime());
  const here = useExchangeStep(() => arrive(id));
  return (
    <Screen
      title={momentWords(plan.starts_at)}
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={here.error} />
          <Button label="I am here" loading={here.isPending} onPress={() => here.mutate()} />
        </>
      }
    >
      <Heading
        title={left > 0 ? `Meet ${name} in ${minutesOf(left)}` : `Meet ${name} now`}
        text={[plan.place.name, plan.place.note].filter(Boolean).join('. ')}
      />
      {them?.arrived_at ? (
        <Banner tone="success" title={`${name} has arrived`} text="At your meetup place." />
      ) : (
        them?.late_minutes && (
          <Banner
            tone="info"
            title={`${name} will be about ${String(them.late_minutes)} minutes late`}
            text="You may wait inside or at a place nearby."
          />
        )
      )}
      <PersonRow person={other} />
      <ExchangeMessage exchange={exchange} />
      {them?.sign && <InfoRow icon="user" title={them.sign} text={`How to recognize ${name}`} />}
      <LinkRow
        icon="pin"
        title="Walking directions"
        onPress={() => void openMap(plan, exchange.campus)}
      />
      <LinkRow
        icon="clock"
        title="I will be late"
        detail={
          exchange.me.late_minutes
            ? `You said about ${String(exchange.me.late_minutes)} minutes`
            : undefined
        }
        onPress={() => onOpen('late')}
      />
      <LinkRow
        icon="calendar"
        title="Change place or time"
        onPress={() => router.push(`/exchanges/change?id=${id}`)}
      />
      <SafetyRow onOpen={onOpen} />
    </Screen>
  );
}

function Waiting({ exchange, plan, onOpen }: PageProps) {
  const { id, other, them, may_leave_at, loan, is_owner } = exchange;
  const name = other.preferred_name;
  const left = useSecondsUntil(new Date(may_leave_at ?? plan.starts_at).getTime());
  const missed = useExchangeStep(() => sayMissed(id));
  return (
    <Screen
      title={plan.place.name}
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={missed.error} />
          <Button
            label="The other student has arrived"
            onPress={() => router.push(nextAtMeetup(exchange).place)}
          />
          <Button
            look="secondary"
            label="The other student did not arrive"
            disabled={left > 0}
            loading={missed.isPending}
            onPress={() => missed.mutate()}
          />
        </>
      }
    >
      <Heading
        done="clock"
        title={`${name} has not arrived yet`}
        text={
          left > 0
            ? `You may leave without any disadvantage in ${minutesOf(left)}.`
            : 'You may leave now without any disadvantage.'
        }
      />
      {them?.late_minutes && (
        <Banner
          tone="info"
          title={`${name} will be about ${String(them.late_minutes)} minutes late`}
          text="Thank you for your patience."
        />
      )}
      {them?.sign && <InfoRow icon="user" title={them.sign} text={`How to recognize ${name}`} />}
      {loan?.picked_up_at && !is_owner && (
        <LinkCard
          icon="camera"
          title="Take a photo of the item now"
          text={`It shows that you were here in time, if ${name} does not come.`}
          onPress={() => router.push(nextAtMeetup(exchange).place)}
        />
      )}
      <ExchangeMessage exchange={exchange} />
      <LinkRow
        icon="pin"
        title="View the map"
        onPress={() => void openMap(plan, exchange.campus)}
      />
      <SafetyRow onOpen={onOpen} />
    </Screen>
  );
}

function BothHere({ exchange, plan, onOpen }: PageProps) {
  const { other, me, them, kind, loan } = exchange;
  const name = other.preferred_name;
  const next = nextAtMeetup(exchange);
  return (
    <Screen
      title={plan.place.name}
      onBack={goBack}
      footer={
        <>
          <Button label={next.label} onPress={() => router.push(next.place)} />
          <Button look="quiet" label={`I cannot find ${name}`} onPress={() => onOpen('find')} />
        </>
      }
    >
      <Heading
        done="pin"
        title={`${name} has arrived`}
        text={them?.sign ? them.sign : plan.place.note || undefined}
      />
      <Timeline
        steps={[
          { title: 'You arrived', text: clockWords(me.arrived_at ?? ''), state: 'done' },
          { title: `${name} arrived`, text: clockWords(them?.arrived_at ?? ''), state: 'done' },
          {
            title: `Greet each other and ${loan ? 'photograph' : 'check'} ${kind === 'swap' ? 'both items' : 'the item'}`,
            text: 'Please take your time',
            state: 'now',
          },
        ]}
      />
      <AppText kind="bodySm" color="textSecondary">
        Please stay at the public place until the exchange is complete.
      </AppText>
      <SafetyRow onOpen={onOpen} />
    </Screen>
  );
}
