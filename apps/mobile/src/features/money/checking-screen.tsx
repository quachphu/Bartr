import { router } from 'expo-router';

import { Button } from '@/components/button';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { Screen } from '@/components/screen';
import { Timeline } from '@/components/timeline';
import { goBack } from '@/lib/go-back';

import { checkWords } from './check-words';
import { title } from './earnings-gate';

/** Figma 15.16, 15.53 and 15.54: the same page says more when the check takes longer. */
export function CheckingScreen({ since }: { since: string | null }) {
  const { phase, sent, until } = checkWords(since);
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <>
          {phase === 'days' ? (
            <Button
              look="secondary"
              label="Contact our team"
              onPress={() => router.push('/help/contact')}
            />
          ) : (
            <Button
              look="quiet"
              label="How long the check takes"
              onPress={() => router.push('/earnings/times')}
            />
          )}
          <Button label="Go to Home" onPress={() => router.dismissTo('/home')} />
        </>
      }
    >
      {phase === 'new' && (
        <Heading
          title="Stripe is checking your details"
          text="You can close BARTR. We send you a message when it is finished."
        />
      )}
      {phase === 'day' && (
        <Heading
          title="Stripe needs a little more time"
          text="This is normal. You do not need to do anything."
        />
      )}
      {phase === 'days' && (
        <Heading
          title="A person at Stripe is reviewing"
          text="We are sorry that this takes so long."
        />
      )}
      <Timeline
        steps={[
          { title: 'You sent your details', text: sent, state: 'done' },
          {
            title: phase === 'days' ? 'Review at Stripe' : 'Stripe is checking',
            text: until,
            state: 'now',
          },
          { title: 'Ready to earn', text: 'We send you a message', state: 'next' },
        ]}
      />
      <InfoRow
        icon="checkCircle"
        title="What you can do now"
        text="Buy, borrow, give away and swap without cash."
      />
    </Screen>
  );
}
