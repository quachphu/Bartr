import { space } from '@bartr/design-tokens';
import { Redirect, router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ExchangeGate } from '@/components/exchange-gate';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { LinkRow } from '@/components/list-row';
import { PlanRows } from '@/components/plan-rows';
import { ProblemBanner } from '@/components/problem-banner';
import { Screen } from '@/components/screen';
import { ToExchange } from '@/components/to-exchange';
import { agreePlan, type Exchange, type Plan } from '@/lib/backend';
import { clockWords, dayAndMonth, momentWords, weekdayOf } from '@/lib/exchange-words';
import { goBack } from '@/lib/go-back';
import { useExchangeStep } from '@/lib/queries';
import { addToCalendar, openMap, tellFriend } from '@/lib/share-meetup';

/** The plan of a meetup: waiting, suggested by the other student, or confirmed. */
export function MeetupScreen({ id }: { id: string }) {
  return (
    <ExchangeGate open id={id} title="Meetup">
      {(exchange) => {
        const { idea, plan } = exchange;
        if (idea) {
          const Page = idea.is_mine ? MyIdea : TheirIdea;
          return <Page exchange={exchange} idea={idea} />;
        }
        if (plan) return <Confirmed exchange={exchange} plan={plan} />;
        return <ToExchange id={id} />;
      }}
    </ExchangeGate>
  );
}

type IdeaProps = { exchange: Exchange; idea: Plan };
const openExchange = (id: string) => router.dismissTo(`/exchanges/${id}`);

/** Figma 7.07. */
function MyIdea({ exchange, idea }: IdeaProps) {
  const { id, other, plan } = exchange;
  const name = other.preferred_name;
  return (
    <Screen
      title="Meetup"
      onClose={() => openExchange(id)}
      footer={
        <>
          <Button label="View the exchange" onPress={() => openExchange(id)} />
          <Button
            look="quiet"
            label="Change the plan"
            onPress={() => router.push(`/exchanges/change?id=${id}`)}
          />
        </>
      }
    >
      <Heading
        title={`Your plan is with ${name}`}
        text={`We will inform you when ${name} agrees or picks another time.`}
      />
      <Card>
        <PlanRows plan={idea} />
      </Card>
      {plan && (
        <AppText kind="bodySm" color="textSecondary">
          {`Until ${name} agrees, your old plan stays: ${momentWords(plan.starts_at)}, ${plan.place.name}.`}
        </AppText>
      )}
      <LinkRow
        icon="share"
        title="Share with a friend"
        detail="They see the place, the time and the preferred name"
        onPress={() => void tellFriend(idea, name)}
      />
    </Screen>
  );
}

/** Figma 7.14 and 12.22. */
function TheirIdea({ exchange, idea }: IdeaProps) {
  const { id, other, plan, them } = exchange;
  const name = other.preferred_name;
  const agree = useExchangeStep(() => agreePlan(idea.id));
  return (
    <Screen
      title={`Meet ${name}`}
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={agree.error} />
          <Button
            label="Agree to this plan"
            loading={agree.isPending}
            onPress={() => agree.mutate()}
          />
          <Button
            look="secondary"
            label="Suggest another time"
            onPress={() => router.push(`/exchanges/change?id=${id}`)}
          />
        </>
      }
    >
      <Heading
        title={
          plan ? `${name} suggests ${clockWords(idea.starts_at)}` : `${name} suggests a meetup`
        }
        text={idea.note || undefined}
      />
      {plan && (
        <View style={styles.compare}>
          <Side name="Your plan now" plan={plan} />
          <Side name={`The idea of ${name}`} plan={idea} />
        </View>
      )}
      <Card>
        <PlanRows plan={idea} />
      </Card>
      {them?.sign && <InfoRow icon="user" title={them.sign} text={`How to recognize ${name}`} />}
    </Screen>
  );
}

const Side = ({ name, plan }: { name: string; plan: Plan }) => (
  <View style={styles.side}>
    <Card tinted>
      <AppText kind="label">{name}</AppText>
      <AppText kind="titleMd">{clockWords(plan.starts_at)}</AppText>
      <AppText kind="bodySm">{dayAndMonth(plan.starts_at)}</AppText>
    </Card>
  </View>
);

/** Figma 7.09. */
function Confirmed({ exchange, plan }: { exchange: Exchange; plan: Plan }) {
  const { id, other, them } = exchange;
  const name = other.preferred_name;
  return (
    <Screen
      onClose={() => openExchange(id)}
      footer={<Button label="Go to the exchange" onPress={() => openExchange(id)} />}
    >
      <Heading
        done="check"
        title={`Your meetup on ${weekdayOf(plan.starts_at)}`}
        text={`You and ${name} agreed. Your meetup is confirmed.`}
      />
      <Card>
        <PlanRows plan={plan} />
        {them?.sign && <InfoRow icon="user" title={them.sign} text={`How to recognize ${name}`} />}
      </Card>
      <View>
        <LinkRow
          icon="calendar"
          title="Add to my calendar"
          detail="With the place and the preferred name"
          onPress={() => void addToCalendar(plan, name)}
        />
        <LinkRow
          icon="share"
          title="Share with a friend"
          onPress={() => void tellFriend(plan, name)}
        />
        <LinkRow
          icon="pin"
          title="Walking directions"
          onPress={() => void openMap(plan, exchange.campus)}
        />
        <LinkRow
          icon="edit"
          title="Change the plan"
          onPress={() => router.push(`/exchanges/change?id=${id}`)}
        />
      </View>
    </Screen>
  );
}

/** Figma 7.13. */
export function ChangePlanScreen({ id }: { id: string }) {
  return (
    <ExchangeGate open id={id} title="Change the plan">
      {(exchange) => <ChangePlan exchange={exchange} />}
    </ExchangeGate>
  );
}

function ChangePlan({ exchange }: { exchange: Exchange }) {
  const { id, other, idea, plan, changes_left: left } = exchange;
  const now = idea ?? plan;
  if (!now) return <Redirect href={`/exchanges/place?id=${id}`} />;
  const day = new Date(now.starts_at).toLocaleDateString('sv-SE');
  const open = (step: 'place' | 'day' | 'time') =>
    router.push(
      `/exchanges/${step}?${new URLSearchParams({
        id,
        place: now.place.id,
        day,
        at: step === 'place' ? now.starts_at : '',
      }).toString()}`,
    );
  const isOver = plan !== null && left === 0;
  return (
    <Screen
      title="Change the plan"
      onBack={goBack}
      footer={
        // While the item is with the borrower, a loan cannot be cancelled.
        !exchange.loan?.picked_up_at && (
          <Button
            look="quiet"
            label="Cancel this exchange"
            onPress={() => router.push(`/exchanges/cancel?id=${id}`)}
          />
        )
      }
    >
      <Heading
        title={isOver ? 'This plan is final' : 'What would you like to change?'}
        text={
          isOver
            ? `You changed it twice already. Please meet as agreed${exchange.loan?.picked_up_at ? '' : ', or cancel the exchange'}.`
            : `${other.preferred_name} must agree to the new plan.`
        }
      />
      {!isOver && (
        <View>
          <LinkRow
            icon="clock"
            title="Another time"
            detail={clockWords(now.starts_at)}
            onPress={() => open('time')}
          />
          <LinkRow
            icon="calendar"
            title="Another day"
            detail={dayAndMonth(now.starts_at)}
            onPress={() => open('day')}
          />
          <LinkRow
            icon="pin"
            title="Another place"
            detail={now.place.name}
            onPress={() => open('place')}
          />
        </View>
      )}
      {!isOver && (
        <AppText kind="bodySm" color="textSecondary">
          You can change an agreed plan twice.
        </AppText>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  compare: { flexDirection: 'row', gap: space[12] },
  side: { flex: 1 },
});
