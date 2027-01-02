import { router } from 'expo-router';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { PriceRow } from '@/components/price-row';
import { Screen } from '@/components/screen';
import type { Money } from '@/lib/backend';
import { enter } from '@/lib/enter';
import { goBack } from '@/lib/go-back';
import { feeWords, showMoney } from '@/lib/money';
import { titleOf } from '@/lib/payment-words';
import { useStart } from '@/lib/queries';

import { canWithdraw, MoneyGate, WithdrawalStop } from './money-gate';
import { StripePageButton } from './stripe-page-button';

const payments = () => router.dismissTo('/payments');
const costWords = ({ cost_cents: cost }: Money) =>
  cost ? `The cost is ${showMoney(cost)} each time.` : 'You see the cost before you confirm.';

/** Figma 15.06. */
export const HoldsScreen = () => (
  <MoneyGate title="Card holds">
    {({ lines, holds_cents }) => {
      const holds = lines.filter(({ state }) => state === 'held');
      return (
        <Screen
          title="Card holds"
          onBack={goBack}
          footer={
            <Button
              look="secondary"
              label="Go to my exchanges"
              onPress={() => enter('/exchanges')}
            />
          }
        >
          {holds.length === 0 ? (
            <EmptyState
              icon="shield"
              title="You have no card holds"
              text="A card hold appears here after you buy or borrow an item."
            />
          ) : (
            <>
              <Heading
                title={`${showMoney(holds_cents)} in card holds`}
                text="A card hold is not a charge."
              />
              <Card>
                {holds.map((line) => (
                  <PriceRow
                    key={line.id}
                    label={titleOf(line)}
                    note={
                      line.kind === 'bought' && line.part === 'hold'
                        ? 'Charged only after damage or loss, never more than this'
                        : 'Charged only when you both confirm'
                    }
                    amount={showMoney(-line.cents)}
                  />
                ))}
              </Card>
              <AppText kind="bodySm" color="textSecondary">
                If an exchange is cancelled, the card hold ends and you pay nothing.
              </AppText>
            </>
          )}
        </Screen>
      );
    }}
  </MoneyGate>
);

/** Figma 15.27. */
export const HowScreen = () => (
  <MoneyGate title="Payments">{(money) => <How money={money} />}</MoneyGate>
);
function How({ money }: { money: Money }) {
  const rule = useStart().data?.prices?.purchase;
  return (
    <Screen
      title="Payments"
      onBack={goBack}
      footer={<Button label="I understand" onPress={goBack} />}
    >
      <Heading title="From a sale to your bank" text="Your money moves in four clear steps." />
      <InfoRow
        icon="card"
        title="A student confirms the payment"
        text="The bank holds the amount. Nothing is charged yet."
      />
      <InfoRow icon="qr" title="You meet and both confirm" text="Now the card is charged." />
      <InfoRow
        icon="clock"
        title="Your part is added to your earnings"
        text="Ready about 2 business days later, if no problem is reported."
      />
      <InfoRow
        icon="building"
        title="You withdraw it to your bank"
        text={`At any time. ${costWords(money)}`}
      />
      <InfoRow
        icon="tag"
        title="You receive the full price that you set"
        text={`The buyer pays our service fee on top${rule ? `: ${feeWords(rule)}` : ''}.`}
      />
      <InfoRow
        icon="info"
        title="Your earnings are only for your bank"
        text="You cannot pay with them in BARTR. You withdraw them."
      />
      <InfoRow
        icon="calendar"
        title="Please withdraw them within one year"
        text="State law has rules for money that is not claimed. We send you reminders."
      />
    </Screen>
  );
}

/** Figma 15.07. Stripe makes the forms, so only Stripe knows which ones exist. */
export const TaxScreen = () => (
  <MoneyGate title="Tax documents">
    {({ setup }) => {
      const hasAccount = setup !== 'not_started' && setup !== 'not_finished';
      return (
        <Screen
          title="Tax documents"
          onBack={goBack}
          footer={hasAccount && <StripePageButton label="Open my page at Stripe" />}
        >
          <EmptyState
            icon="info"
            title={hasAccount ? 'Your tax documents are at Stripe' : 'You have no tax documents'}
            text={
              hasAccount
                ? 'If a tax form is required for you, it is made in January. You find it on your own page at Stripe.'
                : 'If you begin to earn and a tax form is required, you will find the way to it here.'
            }
          />
          <AppText kind="bodySm" color="textSecondary">
            BARTR cannot give tax advice. Please ask a tax adviser about your own situation.
          </AppText>
        </Screen>
      );
    }}
  </MoneyGate>
);

/** Figma 15.34. */
export const ReminderScreen = () => (
  <MoneyGate title="Payments">
    {(money) =>
      money.ready_cents > 0 ? (
        <Screen
          title="Payments"
          onBack={goBack}
          footer={
            <>
              {canWithdraw(money) && (
                <Button label="Withdraw" onPress={() => router.push('/payments/withdraw')} />
              )}
              <Button look="quiet" label="Remind me later" onPress={payments} />
            </>
          }
        >
          <Heading
            title={`${showMoney(money.ready_cents)} is waiting for you`}
            text="It has been in your earnings for some months."
          />
          <WithdrawalStop money={money} />
          <InfoRow icon="building" title="Withdraw it to your bank" text={costWords(money)} />
          <InfoRow
            icon="info"
            title="Why we remind you"
            text="After a long time, state law may require us to hand unclaimed money to the State of California."
          />
        </Screen>
      ) : (
        <Screen title="Payments" onBack={goBack}>
          <EmptyState
            icon="check"
            title="Nothing is waiting"
            text="Your earnings are already on their way or at your bank."
            action="Go to my payments"
            onAction={payments}
          />
        </Screen>
      )
    }
  </MoneyGate>
);
