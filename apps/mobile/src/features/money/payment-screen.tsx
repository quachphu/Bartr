import { router } from 'expo-router';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { LinkRow } from '@/components/list-row';
import { PriceRow } from '@/components/price-row';
import { ProblemRow } from '@/components/problem-row';
import { Screen } from '@/components/screen';
import { Timeline } from '@/components/timeline';
import type { SaleLine } from '@/lib/backend';
import { goBack } from '@/lib/go-back';
import { showMoney } from '@/lib/money';
import { amountWords, saleSteps } from '@/lib/payment-words';

import { MoneyGate } from './money-gate';
import { BankReview, PartTaken, RefundDetails } from './refund-details';
import { WithdrawalDetails } from './withdrawal-details';

const title = 'Payment';
const payments = () => router.dismissTo('/payments');

/** Figma 15.02, 15.04, 15.05 and 15.33. A withdrawal and money that goes back have their own look. */
export const PaymentScreen = ({ id }: { id: string }) => (
  <MoneyGate title={title}>
    {({ lines }) => {
      const line = lines.find((one) => one.id === id);
      if (line?.kind === 'withdrawal') return <WithdrawalDetails line={line} />;
      if (line?.kind === 'refund') return <RefundDetails line={line} />;
      if (line?.kind === 'back') return <PartTaken line={line} />;
      if (line?.kind !== 'sold') return <Unknown />;
      if (line.dispute) return <BankReview line={line} dispute={line.dispute} />;
      return line.state === 'review' ? <UnderReview line={line} /> : <Sold line={line} />;
    }}
  </MoneyGate>
);

/** An old address, or the newest 200 lines do not hold it any more. */
const Unknown = () => (
  <Screen title={title} onBack={goBack}>
    <EmptyState
      icon="card"
      title="We could not find this payment"
      text="Please look at the list of your payments."
      action="Go to my payments"
      onAction={payments}
    />
  </Screen>
);

function Sold({ line }: { line: SaleLine }) {
  const { cents, number, exchange_id, state, name } = line;
  return (
    <Screen title={title} onBack={goBack}>
      <View>
        <AppText kind="display" heading>
          {/* No plus: the seller did not keep it. */}
          {state === 'returned' ? showMoney(cents) : amountWords(cents)}
        </AppText>
        <AppText kind="bodySm" color="textSecondary">
          {`${line.title}, sold to ${name ?? 'a student'}`}
        </AppText>
      </View>
      <Timeline steps={saleSteps(line)} />
      <View>
        <PriceRow label="Exchange number" amount={`D-${String(number)}`} />
        {state === 'paused' && (
          <LinkRow
            icon="building"
            title="Open my earnings setup"
            onPress={() => router.push('/earnings')}
          />
        )}
        <LinkRow
          icon="swap"
          title="View the exchange"
          onPress={() => router.push(`/exchanges/${exchange_id}`)}
        />
        <ProblemRow title="Report a problem" exchange={exchange_id} />
      </View>
    </Screen>
  );
}

function UnderReview({ line: { cents, case_id, ...line } }: { line: SaleLine }) {
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <>
          <Button look="quiet" label="Go to my payments" onPress={payments} />
          <Button label="Explain my view" onPress={() => router.push(`/cases/${case_id ?? ''}`)} />
        </>
      }
    >
      <Heading
        title={`${showMoney(cents)} is under review`}
        text={`A problem was reported with “${line.title}”.`}
      />
      <InfoRow
        icon="chat"
        title="You can explain your view"
        text="Open the report to read it and to answer"
      />
      <InfoRow
        icon="user"
        title="Our team decides"
        text="A person decides. We explain the reason"
      />
      <InfoRow
        icon="checkCircle"
        title="Your other payments are not affected"
        text="You can withdraw the rest of your earnings."
      />
    </Screen>
  );
}
