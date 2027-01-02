import { router } from 'expo-router';
import type { ReactNode } from 'react';

import type { Member } from '@/lib/backend';
import { goBack } from '@/lib/go-back';
import { useMe } from '@/lib/queries';

import { EmptyState } from './empty-state';
import { QueryGate } from './query-gate';
import { Screen } from './screen';

type MemberGateProps = { title: string; children: (me: Member) => ReactNode };

/** A page that belongs to an account. A guest who opens it with a link finds the way to one. */
export function MemberGate({ title, children }: MemberGateProps) {
  return (
    <QueryGate query={useMe()} title={title}>
      {(me) =>
        me?.state === 'active' ? (
          children(me)
        ) : (
          <Screen title={title} onBack={goBack}>
            <EmptyState
              icon="user"
              title="This page belongs to your account"
              text="Please log in or finish your account first."
              action="Open my profile"
              onAction={() => router.dismissTo('/profile')}
            />
          </Screen>
        )
      }
    </QueryGate>
  );
}
