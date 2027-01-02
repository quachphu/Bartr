import { router } from 'expo-router';

import { Button } from '@/components/button';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { Screen } from '@/components/screen';
import { Timeline, type TimelineStep } from '@/components/timeline';
import type { WithdrawalLine } from '@/lib/backend';
import { momentWords } from '@/lib/exchange-words';
import { goBack } from '@/lib/go-back';
import { showMoney } from '@/lib/money';
import { shortDate } from '@/lib/payment-words';

import { StripePageButton } from './stripe-page-button';

const title = 'Withdrawal';
const payments = () => router.dismissTo('/payments');
const contact = () => router.push('/help/contact');

/** Figma 15.25 and 15.32. */
export const WithdrawalDetails = ({ line }: { line: WithdrawalLine }) =>
  line.state === 'returned' ? <Returned line={line} /> : <Sent line={line} />;

function Sent({ line }: { line: WithdrawalLine }) {
  const { state, began_at, sent_at, arrives_on, ended_at, bank_cents } = line;
  const isPaid = state === 'paid';
  const steps: TimelineStep[] = [
    { title: 'You asked to withdraw', text: momentWords(began_at), state: 'done' },
    {
      title: sent_at ? 'Stripe sent it to your bank' : 'Stripe sends it to your bank',
      text: sent_at ? momentWords(sent_at) : 'In a few minutes',
      state: sent_at ? 'done' : 'now',
    },
    {
      title: 'Paid to your bank',
      text:
        isPaid && ended_at
          ? momentWords(ended_at)
          : arrives_on
            ? `About ${shortDate(arrives_on)}`
            : 'In 1 to 3 business days',
      state: isPaid ? 'done' : sent_at ? 'now' : 'next',
    },
  ];
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <>
          <Button label="Go to my payments" onPress={payments} />
          <Button look="quiet" label="Contact our team" onPress={contact} />
        </>
      }
    >
      <Heading
        title={`Your withdrawal is ${isPaid ? 'complete' : 'on its way'}`}
        text={
          isPaid
            ? 'Some banks need a little longer to show it.'
            : `${showMoney(bank_cents)} goes to your bank account.`
        }
      />
      <Timeline steps={steps} />
      {isPaid && (
        <InfoRow
          icon="help"
          title="Is the money not in your account?"
          text="Please wait two more business days, then write to us."
        />
      )}
    </Screen>
  );
}

function Returned({ line: { cents, cost_cents, sent_at } }: { line: WithdrawalLine }) {
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <>
          <Button look="quiet" label="Get help" onPress={contact} />
          <StripePageButton look="primary" label="Update my bank account" />
        </>
      }
    >
      <Heading
        title={sent_at ? 'Your bank returned the money' : 'Stripe could not send the money'}
        text="Perhaps the account is closed, or a number is not correct."
      />
      <InfoRow
        icon="checkCircle"
        title={`${showMoney(-cents)} is back in your earnings`}
        text={
          cost_cents > 0 ? `The ${showMoney(cost_cents)} cost is included.` : 'Nothing is missing.'
        }
      />
      <InfoRow
        icon="building"
        title="Please add your bank account again"
        text="You do it on your own page at Stripe. For your safety, withdrawals then wait some days."
      />
    </Screen>
  );
}
