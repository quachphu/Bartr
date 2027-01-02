import { router } from 'expo-router';

import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Heading } from '@/components/heading';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { Timeline } from '@/components/timeline';
import { answerTime } from '@/lib/contact';
import { enter } from '@/lib/enter';
import { useMe } from '@/lib/queries';

/** Figma 18.04. */
export function PausedScreen() {
  return (
    <QueryGate query={useMe()}>
      {(me) => {
        const why = me?.state === 'active' ? me.paused_why : null;
        return why ? <Paused why={why} /> : <NotPaused />;
      }}
    </QueryGate>
  );
}

const home = () => enter('/home');

function NotPaused() {
  return (
    <Screen onClose={home}>
      <EmptyState
        icon="check"
        title="Your account is open"
        text="You can use everything in BARTR. Your listings wait for you in My items."
        action="Go to Home"
        onAction={home}
      />
    </Screen>
  );
}

function Paused({ why }: { why: string }) {
  return (
    <Screen
      onClose={home}
      footer={
        <>
          <Button
            label="Ask for a review"
            onPress={() => router.push('/help/contact?about=review')}
          />
          <Button
            look="secondary"
            label="View my open exchanges"
            onPress={() => enter('/exchanges')}
          />
        </>
      }
    >
      <Heading
        title="Your account is paused"
        text="You can still view and complete your exchanges, but you cannot start new ones."
      />
      <Banner tone="warning" title="Reason" text={why} />
      <Timeline
        steps={[
          { title: 'We paused your account', text: 'Your listings are hidden', state: 'done' },
          { title: 'You may ask for a review', text: 'Please tell us your view', state: 'now' },
          {
            title: 'A second person decides',
            text: `${answerTime.slice(0, 1).toUpperCase()}${answerTime.slice(1)}`,
            state: 'next',
          },
        ]}
      />
    </Screen>
  );
}
