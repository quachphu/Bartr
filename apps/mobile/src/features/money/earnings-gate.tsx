import { router } from 'expo-router';
import type { ReactNode } from 'react';

import { EmptyState } from '@/components/empty-state';
import { MemberGate } from '@/components/member-gate';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import type { EarningsSetup } from '@/lib/backend';
import { goBack } from '@/lib/go-back';
import { useEarnings, useStart } from '@/lib/queries';

export const title = 'Earnings setup';

/** A page of the earnings setup. Who began can always finish, also after the switch is off. */
export function EarningsGate({ children }: { children: (setup: EarningsSetup) => ReactNode }) {
  return (
    <MemberGate title={title}>
      {() => <StartGate>{(open) => <Gate isOpen={open}>{children}</Gate>}</StartGate>}
    </MemberGate>
  );
}

function StartGate({ children }: { children: (isOpen: boolean) => ReactNode }) {
  return (
    <QueryGate query={useStart()} title={title}>
      {({ switches }) => children(switches.new_sellers)}
    </QueryGate>
  );
}

function Gate({
  isOpen,
  children,
}: {
  isOpen: boolean;
  children: (setup: EarningsSetup) => ReactNode;
}) {
  return (
    <QueryGate query={useEarnings()} title={title}>
      {(setup) =>
        isOpen || setup.state !== 'not_started' ? (
          children(setup)
        ) : (
          <Screen title={title} onBack={goBack}>
            <EmptyState
              icon="tag"
              title="Selling is not open yet"
              text="You can swap items and give them away today."
              action="List an item"
              onAction={() => router.dismissTo('/list')}
            />
          </Screen>
        )
      }
    </QueryGate>
  );
}
