import { Redirect, router } from 'expo-router';
import type { ReactNode } from 'react';

import { codeOf, type Exchange } from '@/lib/backend';
import { goBack } from '@/lib/go-back';
import { useExchange } from '@/lib/queries';

import { EmptyState } from './empty-state';
import { QueryGate } from './query-gate';
import { Screen } from './screen';

type ExchangeGateProps = {
  id: string;
  title?: string;
  /** Asks again every few seconds, while both students stand next to each other. */
  live?: boolean;
  /** This step is only possible while the exchange is open. After that, or while Stripe works, its page is shown. */
  open?: boolean;
  children: (exchange: Exchange) => ReactNode;
};

/** Loads one exchange of this student. */
export function ExchangeGate({ id, title, live, open, children }: ExchangeGateProps) {
  const exchange = useExchange(id, live);
  if (exchange.error && codeOf(exchange.error) === 'not_found') {
    return (
      <Screen title={title} onBack={goBack}>
        <EmptyState
          icon="exchange"
          title="We could not find this exchange"
          text="All of your exchanges are in one list."
          action="Go to my exchanges"
          onAction={() => router.dismissTo('/exchanges')}
        />
      </Screen>
    );
  }
  const isOver = exchange.data?.state !== 'open' || exchange.data.payment?.state === 'taking';
  if (open && exchange.data && isOver) {
    return <Redirect href={`/exchanges/${id}`} />;
  }
  return (
    <QueryGate query={exchange} title={title}>
      {children}
    </QueryGate>
  );
}
