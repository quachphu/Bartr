import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';

import { codeOf, type Exchange } from '@/lib/backend';
import { goBack } from '@/lib/go-back';
import { useExchange } from '@/lib/queries';

import { EmptyState } from './empty-state';
import { QueryGate } from './query-gate';
import { Screen } from './screen';
import { ToExchange } from './to-exchange';

type ExchangeGateProps = {
  id: string;
  title?: string;
  /** Asks again every few seconds, while both students stand next to each other. */
  live?: boolean;
  /** This step is only possible while the exchange is open. After that, or while Stripe works, its page is shown. */
  open?: boolean;
  children: (exchange: Exchange) => ReactNode;
};

/** A loan has two meetups. A page that was opened for the pickup must not become a page for the return. */
function stageOf({ state, payment, loan }: Exchange) {
  if (state !== 'open' || payment?.state === 'taking' || loan?.returned_at) return 'over';
  return loan?.picked_up_at ? 'return' : 'first';
}
function WhileIn({ id, stage, children }: { id: string; stage: string; children: ReactNode }) {
  const [first] = useState(stage);
  return stage === first ? children : <ToExchange id={id} />;
}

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
  const isOver = exchange.data && stageOf(exchange.data) === 'over';
  if (open && isOver) {
    return <ToExchange id={id} />;
  }
  return (
    <QueryGate query={exchange} title={title}>
      {(data) =>
        open ? (
          <WhileIn key={id} id={id} stage={stageOf(data)}>
            {children(data)}
          </WhileIn>
        ) : (
          children(data)
        )
      }
    </QueryGate>
  );
}
