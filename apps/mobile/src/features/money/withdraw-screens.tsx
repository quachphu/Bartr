import { randomUUID } from 'expo-crypto';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { MemberGate } from '@/components/member-gate';
import { PriceRow } from '@/components/price-row';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import type { Bank, Money } from '@/lib/backend';
import { goBack } from '@/lib/go-back';
import { centsOf } from '@/lib/item-draft';
import { showMoney } from '@/lib/money';
import { useMoneyAndBank, useWithdraw } from '@/lib/queries';

import { canWithdraw, MoneyGate, WithdrawalStop } from './money-gate';
import { StripePageButton } from './stripe-page-button';

const title = 'Withdraw';
const payments = () => router.dismissTo('/payments');

type Ready = { ready: number; cost: number; bank: Bank; money: Money };
type GateProps = { children: (ready: Ready) => ReactNode };

/** Asks Stripe first. The pages below open only when a withdrawal is possible now. */
const WithdrawGate = ({ children }: GateProps) => (
  <MemberGate title={title}>{() => <AskGate>{children}</AskGate>}</MemberGate>
);
const AskGate = ({ children }: GateProps) => (
  <QueryGate query={useMoneyAndBank()} title={title}>
    {({ money, bank }) =>
      canWithdraw(money) && bank && money.cost_cents !== null ? (
        children({ ready: money.ready_cents, cost: money.cost_cents, bank, money })
      ) : (
        <NotNow money={money} bank={bank} />
      )
    }
  </QueryGate>
);

function NotNow({ money, bank }: { money: Money; bank: Bank | null }) {
  const needsBank = canWithdraw(money) && !bank;
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={<Button label="Go to my payments" onPress={payments} />}
    >
      <Heading
        title={needsBank ? 'Please add a bank account' : 'A withdrawal is not possible now'}
        text={
          needsBank
            ? 'Stripe does not know where to send your earnings. You add it on your own page at Stripe.'
            : money.ready_cents > 0
              ? `${showMoney(money.ready_cents)} is safe in your earnings.`
              : 'Nothing is ready to withdraw yet.'
        }
      />
      {needsBank ? (
        <StripePageButton label="Update my bank account" />
      ) : (
        <WithdrawalStop money={money} />
      )}
    </Screen>
  );
}

const BankCard = ({ bank: { name, last4 } }: { bank: Bank }) => (
  <Card>
    <InfoRow
      icon="building"
      title={`${name}, ending ${last4}`}
      text="Arrives in 1 to 3 business days"
    />
  </Card>
);

/** Figma 15.24. */
export const WithdrawScreen = () => <WithdrawGate>{(ready) => <Amount {...ready} />}</WithdrawGate>;

function Amount({ ready, cost, bank }: Ready) {
  const [text, setText] = useState((ready / 100).toFixed(2));
  const cents = centsOf(text);
  const problem =
    text.trim() === ''
      ? undefined
      : cents === undefined
        ? 'Please write an amount, such as 25 or 25.50'
        : cents > ready
          ? `You can withdraw up to ${showMoney(ready)}`
          : cents <= cost
            ? `Please choose more than the cost of ${showMoney(cost)}`
            : undefined;
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <>
          <Button
            label="Review"
            disabled={cents === undefined || problem !== undefined}
            onPress={() => router.push(`/payments/review?cents=${String(cents)}`)}
          />
          <StripePageButton look="quiet" label="Change my bank account" />
        </>
      }
    >
      <Heading
        title="How much would you like to withdraw?"
        text={`${showMoney(ready)} is ready to withdraw.`}
      />
      <TextField
        label="Amount"
        before="$"
        inputMode="decimal"
        maxLength={9}
        value={text}
        problem={problem}
        help="You may enter a smaller amount."
        onChangeText={setText}
      />
      <BankCard bank={bank} />
      {cost > 0 && (
        <InfoRow
          icon="info"
          title={`The cost is ${showMoney(cost)} each time`}
          text="Tip: withdraw several sales together and pay it once."
        />
      )}
      <AppText kind="bodySm" color="textSecondary">
        After a change of your bank account, withdrawals wait some days for your safety.
      </AppText>
    </Screen>
  );
}

/** Figma 15.08. */
export const ReviewScreen = ({ cents }: { cents: number }) => (
  <WithdrawGate>
    {(ready) =>
      Number.isInteger(cents) && cents > ready.cost && cents <= ready.ready ? (
        <Review {...ready} cents={cents} />
      ) : (
        <Screen title={title} onBack={goBack}>
          <EmptyState
            icon="card"
            title="Please choose the amount again"
            text="This amount is not possible any more. Nothing was sent."
            action="Choose the amount"
            onAction={() => router.dismissTo('/payments/withdraw')}
          />
        </Screen>
      )
    }
  </WithdrawGate>
);

function Review({ cents, cost, bank, money }: Ready & { cents: number }) {
  // Two taps, or a second try after a lost answer, stay one withdrawal.
  const [key] = useState(randomUUID);
  const withdraw = useWithdraw(key);
  const receives = showMoney(cents - cost);
  const isFirst = !money.lines.some(({ kind, state }) => kind === 'withdrawal' && state === 'paid');
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={withdraw.error} />
          <Button
            label={`Withdraw ${receives}`}
            loading={withdraw.isPending}
            onPress={() =>
              withdraw.mutate(
                { cents, cost },
                { onSuccess: ({ id }) => router.replace(`/payments/sent?id=${id}`) },
              )
            }
          />
        </>
      }
    >
      <Heading title={`Withdraw ${showMoney(cents)}`} />
      <Card>
        <PriceRow label="Your earnings" amount={showMoney(cents)} />
        <PriceRow
          label="Withdrawal cost"
          note="The same for any amount"
          amount={`−${showMoney(cost)}`}
        />
        <PriceRow total label="You receive" amount={receives} />
      </Card>
      <BankCard bank={bank} />
      <AppText kind="bodySm" color="textSecondary">
        {`Stripe sends the money. BARTR never sees your bank password.${isFirst ? ' Your first withdrawal can take longer.' : ''}`}
      </AppText>
    </Screen>
  );
}

/** Figma 15.09. */
export const SentScreen = ({ id }: { id: string }) => (
  <MoneyGate title={title}>
    {({ lines }) => {
      const line = lines.find((one) => one.id === id);
      const amount = line?.kind === 'withdrawal' ? showMoney(line.bank_cents) : 'Your withdrawal';
      return (
        <Screen onBack={payments} footer={<Button label="Done" onPress={payments} />}>
          <Heading
            done="check"
            title={`${amount} is on its way`}
            text="It reaches your bank in 1 to 3 business days."
          />
        </Screen>
      );
    }}
  </MoneyGate>
);
