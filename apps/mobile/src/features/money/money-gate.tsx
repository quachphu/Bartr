import { router } from 'expo-router';
import type { ReactNode } from 'react';

import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { MemberGate } from '@/components/member-gate';
import { QueryGate } from '@/components/query-gate';
import type { Money } from '@/lib/backend';
import { showMoney } from '@/lib/money';
import { problemWords } from '@/lib/problem-words';
import { useMoney, useStart } from '@/lib/queries';

import { SellingClosed } from './earnings-gate';
import { StripePageButton } from './stripe-page-button';

type MoneyGateProps = { title: string; children: (money: Money) => ReactNode };

/** A page about the student's own money. */
export const MoneyGate = ({ title, children }: MoneyGateProps) => (
  <MemberGate title={title}>{() => <Gate title={title}>{children}</Gate>}</MemberGate>
);
/** Who has earnings or paid something always finds it, also after the switch is off. */
function Gate({ title, children }: MoneyGateProps) {
  const switches = useStart().data?.switches;
  return (
    <QueryGate query={useMoney()} title={title}>
      {(money) =>
        switches?.new_sellers || switches?.paid_deals || money.lines.length > 0 ? (
          children(money)
        ) : (
          <SellingClosed title={title} />
        )
      }
    </QueryGate>
  );
}

const isTooSmall = ({ ready_cents, cost_cents }: Money) => ready_cents <= (cost_cents ?? 0);
export const canWithdraw = (money: Money) => money.stop === null && !isTooSmall(money);

const open = {
  withdrawals_paused: {
    label: 'Open my earnings setup',
    go: () => router.push('/earnings'),
  },
  account_paused: { label: 'Read why', go: () => router.push('/settings/paused') },
};

/** Why a withdrawal is not possible now, and the next step. Nobody finds out at the last tap. */
export function WithdrawalStop({ money }: { money: Money }) {
  const { stop, cost_cents, withdrawal_id } = money;
  if (stop === 'withdrawal_open') {
    return (
      <>
        <Banner tone="info" {...problemWords(stop)} />
        <Button
          look="secondary"
          label="View my withdrawal"
          onPress={() => router.push(`/payments/${withdrawal_id ?? ''}`)}
        />
      </>
    );
  }
  if (stop === 'debt_open') {
    const open = money.lines.find(({ kind, state }) => kind === 'back' && state === 'open');
    return (
      <>
        <Banner
          tone="warning"
          title={`${showMoney(money.debt_cents)} is still open`}
          text={problemWords(stop).text}
        />
        {open && (
          <Button
            look="secondary"
            label="Read why"
            onPress={() => router.push(`/payments/${open.id}`)}
          />
        )}
      </>
    );
  }
  if (money.ready_cents === 0) return null;
  if (stop) {
    const next = stop in open ? open[stop as keyof typeof open] : undefined;
    return (
      <>
        <Banner tone="warning" {...problemWords(stop)} />
        {next && <Button look="secondary" label={next.label} onPress={next.go} />}
        {stop === 'bank_refused' && <StripePageButton label="Update my bank account" />}
      </>
    );
  }
  return isTooSmall(money) ? (
    <Banner
      tone="info"
      title="Your earnings are still small"
      text={`A withdrawal costs ${showMoney(cost_cents ?? 0)}. Your earnings stay yours and grow with your next sale.`}
    />
  ) : null;
}
