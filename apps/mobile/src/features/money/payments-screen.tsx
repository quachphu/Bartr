import { space } from '@bartr/design-tokens';
import { router } from 'expo-router';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { LinkRow } from '@/components/list-row';
import { Screen } from '@/components/screen';
import type { EarningsSetup, Money, MoneyLine } from '@/lib/backend';
import { goBack } from '@/lib/go-back';
import { showMoney } from '@/lib/money';
import { amountWords, shortDate, stateWords, titleOf } from '@/lib/payment-words';
import { useStart } from '@/lib/queries';
import { useTheme } from '@/theme/use-theme';

import { canWithdraw, MoneyGate, WithdrawalStop } from './money-gate';

/** Figma 15.01 and 15.21. */
export const PaymentsScreen = () => (
  <MoneyGate title="Payments">{(money) => <Payments money={money} />}</MoneyGate>
);

const setupWords: Record<EarningsSetup['state'], string> = {
  not_started: 'Not started',
  not_finished: 'Not finished',
  checking: 'Being checked',
  ready: 'Ready to earn',
  action_needed: 'Action needed',
  paused: 'Paused',
  not_available: 'Not available',
};

function Payments({ money }: { money: Money }) {
  const { ready_cents, soon_cents, holds_cents, setup, lines } = money;
  const isSelling = useStart().data?.switches.new_sellers === true;
  const next = lines.find(
    ({ kind, state }) => kind === 'sold' && state !== 'ready' && state !== 'returned',
  );
  return (
    <Screen
      title="Payments"
      onBack={goBack}
      footer={
        canWithdraw(money) && (
          <Button label="Withdraw" onPress={() => router.push('/payments/withdraw')} />
        )
      }
    >
      <View>
        <AppText color="textSecondary">Ready to withdraw</AppText>
        <AppText kind="display" heading>
          {showMoney(ready_cents)}
        </AppText>
      </View>
      <WithdrawalStop money={money} />
      <View>
        {soon_cents > 0 && next && (
          <LinkRow
            icon="clock"
            title="Not ready yet"
            detail={
              next.state === 'soon' ? 'About 2 business days after the meetup' : stateWords(next)
            }
            value={showMoney(soon_cents)}
            onPress={() => router.push(`/payments/${next.id}`)}
          />
        )}
        <LinkRow
          icon="building"
          title="Earnings setup"
          value={setupWords[setup]}
          onPress={() => router.push('/earnings')}
        />
        {holds_cents > 0 && (
          <LinkRow
            icon="shield"
            title="Card holds"
            value={showMoney(holds_cents)}
            onPress={() => router.push('/payments/holds')}
          />
        )}
        <LinkRow
          icon="info"
          title="How earnings work"
          onPress={() => router.push('/payments/how')}
        />
        <LinkRow icon="info" title="Tax documents" onPress={() => router.push('/payments/tax')} />
      </View>
      {lines.length > 0 ? (
        <View>
          <AppText kind="titleSm" heading>
            All payments
          </AppText>
          {lines.map((line) => (
            <LineRow key={`${line.kind} ${line.id}`} line={line} />
          ))}
        </View>
      ) : (
        <EmptyState
          icon="card"
          title="No payments yet"
          text="When you sell or lend an item, your payment appears here."
          {...(isSelling && {
            action: 'List an item',
            onAction: () => router.dismissTo('/list'),
          })}
        />
      )}
    </Screen>
  );
}

const open = (line: MoneyLine) => {
  if (line.kind !== 'bought') router.push(`/payments/${line.id}`);
  else if (line.state === 'held') router.push('/payments/holds');
  else router.push(`/exchanges/record?id=${line.exchange_id}`);
};

/** One line of the table. On a narrow phone or with large text, the date and the state move below the title. */
function LineRow({ line }: { line: MoneyLine }) {
  const theme = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const isWide = width / fontScale >= 360;
  const title = titleOf(line);
  const date = shortDate(line.began_at);
  const state = stateWords(line);
  const amount = amountWords(line.cents);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${date}, ${state}, ${amount}`}
      onPress={() => open(line)}
      style={({ pressed }) => [
        styles.row,
        { borderColor: theme.borderSubtle },
        pressed && { backgroundColor: theme.bgSecondary },
      ]}
    >
      {isWide && (
        <AppText kind="bodySm" style={styles.date}>
          {date}
        </AppText>
      )}
      <View style={styles.title}>
        <AppText kind="bodySm">{title}</AppText>
        {!isWide && <AppText kind="bodySm" color="textSecondary">{`${date}, ${state}`}</AppText>}
      </View>
      {isWide && (
        <AppText kind="bodySm" color="textSecondary" style={styles.state}>
          {state}
        </AppText>
      )}
      <AppText kind="bodySm" style={styles.amount}>
        {amount}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    minHeight: 56,
    paddingVertical: space[12],
    borderBottomWidth: 1,
  },
  date: { width: 48 },
  title: { flex: 1, gap: space[2] },
  state: { width: 88 },
  amount: { minWidth: 64, textAlign: 'right' },
});
