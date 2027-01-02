import { radius, space } from '@bartr/design-tokens';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { PriceRow } from '@/components/price-row';
import { Screen } from '@/components/screen';
import { Timeline, type TimelineStep } from '@/components/timeline';
import type { BackLine, RefundLine, SaleLine } from '@/lib/backend';
import { momentWords } from '@/lib/exchange-words';
import { goBack } from '@/lib/go-back';
import { showMoney } from '@/lib/money';
import { useTheme } from '@/theme/use-theme';

const title = 'Payment';
const payments = () => router.dismissTo('/payments');
const contact = (number: number) => router.push(`/help/contact?exchange=${String(number)}`);

/** Figma 15.37 and 15.38, for the buyer. */
export const RefundDetails = ({ line }: { line: RefundLine }) =>
  line.state === 'returned' ? <SentBack line={line} /> : <Started line={line} />;

function Started({ line }: { line: RefundLine }) {
  const { cents, state, began_at, sent_at, ended_at, number, words } = line;
  const isOver = state === 'settled';
  const steps: TimelineStep[] = [
    { title: 'Our team accepted the refund', text: momentWords(began_at), state: 'done' },
    {
      title: sent_at ? 'We started the refund' : 'We start the refund',
      text: sent_at ? momentWords(sent_at) : 'In a few minutes',
      state: sent_at ? 'done' : 'now',
    },
    isOver
      ? {
          title: 'We paid it in another way',
          text: momentWords(ended_at ?? began_at),
          state: 'done',
        }
      : { title: 'Your bank shows it', text: 'Usually after 5 to 10 days', state: 'next' },
  ];
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <>
          <Button look="quiet" label="It did not arrive" onPress={() => contact(number)} />
          <Button label="Go to my payments" onPress={payments} />
        </>
      }
    >
      <Heading
        title={`Your refund of ${showMoney(cents)} ${isOver ? 'is complete' : 'has started'}`}
        text={
          isOver
            ? 'Our team agreed on the way with you.'
            : 'It goes back to the card that you used.'
        }
      />
      <Timeline steps={steps} />
      <InfoRow icon="chat" title="The reason" text={words} />
      {!isOver && (
        <InfoRow
          icon="info"
          title="“Started” does not mean “received”"
          text="We tell you if your bank sends it back."
        />
      )}
    </Screen>
  );
}

function SentBack({ line: { cents, number } }: { line: RefundLine }) {
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <>
          <Button look="quiet" label="Go to my payments" onPress={payments} />
          <Button label="Contact our team" onPress={() => contact(number)} />
        </>
      }
    >
      <Banner
        tone="warning"
        title="Your bank sent the refund back"
        text="The card is probably closed."
      />
      <InfoRow
        icon="card"
        title={`Your ${showMoney(cents)} stays yours`}
        text="We keep it apart for you."
      />
      <InfoRow
        icon="chat"
        title="Our team finds another way with you"
        text="Please do not send card or bank numbers in a message."
      />
    </Screen>
  );
}

/** Figma 15.36, for the seller: what goes back, and what is still open. */
export function PartTaken({ line }: { line: BackLine }) {
  const { open_cents, cents, why, words, name, number } = line;
  const theme = useTheme();
  const part = -cents;
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <>
          <Button look="quiet" label="I do not agree" onPress={() => contact(number)} />
          <Button label="I understand" onPress={payments} />
        </>
      }
    >
      <Banner
        tone="warning"
        title={`${showMoney(part)} goes back to ${name ?? 'the buyer'}`}
        text={`It is about “${line.title}”. ${why === 'dispute' ? 'The bank decided for the buyer.' : `The reason: ${words ?? ''}`}`}
      />
      <View
        style={[styles.sums, { borderColor: theme.borderSubtle, backgroundColor: theme.bgSurface }]}
      >
        <PriceRow
          label="Your part of the sale"
          {...(open_cents > 0 && { note: 'You already withdrew it' })}
          amount={showMoney(part)}
        />
        <PriceRow label="Taken from your earnings" amount={`−${showMoney(part - open_cents)}`} />
        <PriceRow total label="Still open" amount={showMoney(open_cents)} />
      </View>
      {open_cents > 0 ? (
        <InfoRow
          icon="card"
          title="Your next earnings pay it first"
          text="Withdrawals wait until nothing is open."
        />
      ) : (
        <InfoRow
          icon="checkCircle"
          title="Nothing is open"
          text="You can withdraw the rest of your earnings."
        />
      )}
      {why === 'refund' ? (
        <InfoRow
          icon="clock"
          title="You can ask for one more review"
          text="Another person looks at it."
        />
      ) : (
        <InfoRow
          icon="chat"
          title="Do you have a question?"
          text="Our team explains what the bank decided."
        />
      )}
    </Screen>
  );
}

type BankReviewProps = { line: SaleLine; dispute: NonNullable<SaleLine['dispute']> };

/** Figma 15.39, for the seller, while a bank decides. */
export function BankReview({ line, dispute }: BankReviewProps) {
  const { cents, name, number } = line;
  const { since, is_answered } = dispute;
  const steps: TimelineStep[] = [
    { title: 'The bank informed us', text: momentWords(since), state: 'done' },
    {
      title: is_answered
        ? 'We answered with the exchange record'
        : 'We answer with the exchange record',
      text: 'Photos, both codes and messages',
      state: is_answered ? 'done' : 'now',
    },
    {
      title: 'The bank decides',
      text: 'This can take 2 to 3 months',
      state: is_answered ? 'now' : 'next',
    },
  ];
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <>
          <Button look="quiet" label="Go to my payments" onPress={payments} />
          <Button label="Explain my view" onPress={() => contact(number)} />
        </>
      }
    >
      <Banner
        tone="warning"
        title={`${name ?? 'The buyer'} asked the bank for the money back`}
        text={`It is about “${line.title}”, ${showMoney(cents)}.`}
      />
      <Timeline steps={steps} />
      <InfoRow
        icon="card"
        title={`${showMoney(cents)} waits`}
        text="Your other earnings are not affected."
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  sums: { borderWidth: 1, borderRadius: radius.sm, paddingHorizontal: space[16] },
});
