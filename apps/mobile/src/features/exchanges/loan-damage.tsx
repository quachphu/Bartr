import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { CasePhotos } from '@/components/case-photos';
import { ExchangeGate } from '@/components/exchange-gate';
import { ExchangeMessage } from '@/components/exchange-message';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { ItemSummary } from '@/components/item-sides';
import { LinkRow } from '@/components/list-row';
import { OptionCard } from '@/components/option-card';
import { PersonRow } from '@/components/person-row';
import { PriceRow } from '@/components/price-row';
import { ProblemBanner } from '@/components/problem-banner';
import { ProblemRow } from '@/components/problem-row';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { Timeline } from '@/components/timeline';
import { answerCase, reportDamage, type Case, type DamageKind } from '@/lib/backend';
import { aboutWords, damageKinds, lossKinds } from '@/lib/case-words';
import { mainItem, momentWords, untilWords, untilTime } from '@/lib/exchange-words';
import { goBack } from '@/lib/go-back';
import { centsOf } from '@/lib/item-draft';
import { showMoney } from '@/lib/money';
import { newKey } from '@/lib/new-key';
import { useCaseAction, useExchangeStep } from '@/lib/queries';
import { optionStyles } from '@/theme/option-styles';

import { BeforeAndNow, LoanPhotosLink } from './loan-photos';
import { NewHoldCard, type LoanProps } from './loan-parts';

/** Figma 11.15. The lender reports damage while the inspection is open. */
export function DamageScreen({ id }: { id: string }) {
  return (
    <ExchangeGate id={id} title="Report damage">
      {(exchange) =>
        exchange.loan && exchange.is_owner && exchange.loan.state === 'returned' ? (
          <Damage exchange={exchange} loan={exchange.loan} />
        ) : (
          <NothingToReport id={id} />
        )
      }
    </ExchangeGate>
  );
}

/** Figma 10.34. The borrower tells early that something happened to the item. */
export function LossScreen({ id }: { id: string }) {
  return (
    <ExchangeGate id={id} title="Report a problem">
      {(exchange) =>
        exchange.loan && !exchange.is_owner && exchange.loan.state === 'borrowed' ? (
          <Loss exchange={exchange} loan={exchange.loan} />
        ) : (
          <NothingToReport id={id} />
        )
      }
    </ExchangeGate>
  );
}

const NothingToReport = ({ id }: { id: string }) => (
  <Screen
    title="Report a problem"
    onBack={goBack}
    footer={
      <Button label="Go to the exchange" onPress={() => router.dismissTo(`/exchanges/${id}`)} />
    }
  >
    <Heading
      title="This report is not possible now"
      text="The page of your loan shows the next step."
    />
    <ProblemRow title="Contact our team" exchange={id} />
  </Screen>
);

type Report = { kind: DamageKind; cents: number | null };
function useReport(id: string, words: string) {
  const [key] = useState(newKey);
  const send = useExchangeStep(({ kind, cents }: Report) =>
    reportDamage(key, id, kind, cents, words),
  );
  return {
    send,
    now: (report: Report) =>
      send.mutate(report, { onSuccess: () => router.dismissTo(`/exchanges/${id}`) }),
  };
}

type KindsProps = {
  kinds: typeof damageKinds;
  kind: DamageKind | undefined;
  onChange: (kind: DamageKind) => void;
};
const Kinds = ({ kinds, kind, onChange }: KindsProps) => (
  <View accessibilityRole="radiogroup" style={optionStyles.list}>
    {kinds.map(({ value, title, text, icon }) => (
      <OptionCard
        key={value}
        single
        icon={icon}
        title={title}
        text={text}
        selected={kind === value}
        onPress={() => onChange(value)}
      />
    ))}
  </View>
);

function Damage({ exchange, loan }: LoanProps) {
  const { id, other } = exchange;
  const [kind, setKind] = useState<DamageKind>();
  const [price, setPrice] = useState('');
  const [words, setWords] = useState('');
  const { send, now } = useReport(id, words);
  const name = other.preferred_name;
  const value = showMoney(loan.value_cents);
  const cents = centsOf(price);
  const problem =
    price.trim() === ''
      ? undefined
      : cents === undefined
        ? 'Please enter an amount, such as 12.00'
        : cents > loan.value_cents
          ? `Please enter ${value} or less.`
          : undefined;
  return (
    <Screen
      title="Report damage"
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={send.error} />
          <Button
            label={`Send to ${name}`}
            disabled={!kind || words.trim() === '' || problem !== undefined}
            loading={send.isPending}
            onPress={() => kind && now({ kind, cents: cents ?? null })}
          />
        </>
      }
    >
      <Heading title="What kind of damage is it?" />
      <Kinds kinds={damageKinds} kind={kind} onChange={setKind} />
      <TextField
        multiline
        label="Please explain"
        placeholder="For example: a small stain at the left sleeve"
        maxLength={2000}
        value={words}
        onChangeText={setWords}
      />
      <TextField
        label="Fair cost of the repair (optional)"
        placeholder="$0.00"
        keyboardType="decimal-pad"
        help={`Never more than the item value of ${value}. Without an amount, our team decides.`}
        value={price}
        problem={problem}
        onChangeText={setPrice}
      />
      <BeforeAndNow exchange={exchange} />
      <Banner
        tone="info"
        title={`${name} has 24 hours to answer`}
        text="You can add photos of the damage on the next page. Nothing is taken before a person has decided, or you both agree."
      />
    </Screen>
  );
}

function Loss({ exchange, loan }: LoanProps) {
  const { id, other } = exchange;
  const [kind, setKind] = useState<DamageKind>();
  const [words, setWords] = useState('');
  const { send, now } = useReport(id, words);
  const name = other.preferred_name;
  return (
    <Screen
      title="Report a problem"
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={send.error} />
          <Button
            label={`Send to ${name}`}
            disabled={!kind || words.trim() === ''}
            loading={send.isPending}
            onPress={() => kind && now({ kind, cents: null })}
          />
        </>
      }
    >
      <Heading
        title="Thank you for telling us early"
        text="Being open helps both of you. Nothing is taken before a person has decided."
      />
      <Kinds kinds={lossKinds} kind={kind} onChange={setKind} />
      <TextField
        multiline
        label="Please explain"
        maxLength={2000}
        value={words}
        onChangeText={setWords}
      />
      <View>
        <AppText kind="titleSm" heading>
          The most you may pay
        </AppText>
        <PriceRow label="Small damage" note="A fair repair price" amount="Up to the value" />
        <PriceRow
          label="Lost or not wearable"
          note="The value you both agreed on"
          amount={showMoney(loan.value_cents)}
        />
      </View>
      {kind === 'broken' && (
        <AppText kind="bodySm" color="textSecondary">
          {`Please return the item as you agreed. ${name} looks at it then.`}
        </AppText>
      )}
    </Screen>
  );
}

/** Figma 11.16 for the student who waits, and 10.28 for the student who answers. */
export function ReportedLoan({ exchange, loan, claim }: LoanProps & { claim: Case }) {
  return claim.can_answer ? (
    <AnswerReport exchange={exchange} loan={loan} claim={claim} />
  ) : (
    <WaitForDecision exchange={exchange} loan={loan} claim={claim} />
  );
}

function AnswerReport({ exchange, loan, claim }: LoanProps & { claim: Case }) {
  const { id, other } = exchange;
  const { asked_cents: asked } = claim;
  const name = other.preferred_name;
  const agree = useCaseAction(() => answerCase(claim.id, '', true));
  return (
    <Screen
      title="Damage report"
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={agree.error} />
          <Button
            label="I agree"
            loading={agree.isPending}
            onPress={() => agree.mutate(undefined)}
          />
          <Button
            look="secondary"
            label="I do not agree"
            disabled={agree.isPending}
            onPress={() => router.push(`/cases/${claim.id}`)}
          />
        </>
      }
    >
      <Heading
        title={`${name} reported damage`}
        text={`Please look at the photos and answer ${untilWords(claim.answer_by)}.`}
      />
      <NewHoldCard exchange={exchange} loan={loan} />
      <Card tinted>
        <AppText kind="label">{aboutWords(claim)}</AppText>
        <AppText>{claim.words}</AppText>
      </Card>
      <BeforeAndNow exchange={exchange} />
      <CasePhotos id={claim.id} canAdd={false} />
      {asked !== null ? (
        <View>
          <PriceRow
            total
            label="Repair or cleaning"
            note={`${name} added the price`}
            amount={showMoney(asked)}
          />
          <PriceRow
            hold
            label="Not charged"
            note="The rest of the card hold"
            amount={showMoney(loan.value_cents - asked)}
          />
        </View>
      ) : (
        <InfoRow
          icon="user"
          title={`${name} did not name a price`}
          text="If you agree, a person in our team decides on a fair amount."
        />
      )}
      <AppText kind="bodySm" color="textSecondary">
        {asked !== null
          ? 'If you agree, this amount is taken from the card hold. If you do not agree, a person in our team decides. You can ask for one more review.'
          : 'If you do not agree, a person in our team decides too. You can ask for one more review.'}
      </AppText>
      <ExchangeMessage exchange={exchange} />
      <ProblemRow title="Contact our team" exchange={id} />
    </Screen>
  );
}

function WaitForDecision({ exchange, loan, claim }: LoanProps & { claim: Case }) {
  const { other, is_owner: isLender } = exchange;
  const name = other.preferred_name;
  const { answered_at: answered, answer_by } = claim;
  const isOver = answered === null && new Date(answer_by) < new Date();
  const item = mainItem(exchange);
  return (
    <Screen
      title="Damage report"
      onBack={goBack}
      footer={
        <Button
          look="secondary"
          label="View the report"
          onPress={() => router.push(`/cases/${claim.id}`)}
        />
      }
    >
      <Heading
        title={
          answered || isOver
            ? 'A person in our team decides now'
            : isLender
              ? `${name} has 24 hours to answer`
              : 'Thank you for your answer'
        }
        text="Nothing is taken before a person has decided."
      />
      <NewHoldCard exchange={exchange} loan={loan} />
      {item && <ItemSummary item={item} text={`The case number is ${claim.number}`} />}
      <Timeline
        steps={[
          {
            title: claim.is_mine ? 'You reported damage' : `${name} reported damage`,
            text: momentWords(claim.created_at),
            state: 'done',
          },
          {
            title: answered
              ? claim.is_mine
                ? `${name} answered`
                : 'You answered'
              : claim.is_mine
                ? `${name} can answer`
                : 'You can answer',
            text: answered ? momentWords(answered) : untilTime(answer_by),
            state: answered || isOver ? 'done' : 'now',
          },
          {
            title: 'You agree together, or our team decides',
            text: 'A person compares the photos. We aim for 12 hours',
            state: answered || isOver ? 'now' : 'next',
          },
          {
            title: 'You both receive the result',
            text: 'Each of you can ask for one more review within 3 days',
            state: 'next',
          },
        ]}
      />
      <CasePhotos canAdd id={claim.id} />
      <PersonRow person={other} />
      <ExchangeMessage exchange={exchange} />
      <LoanPhotosLink exchange={exchange} />
      <LinkRow icon="help" title="Contact our team" onPress={() => router.push('/help/contact')} />
    </Screen>
  );
}
