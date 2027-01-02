import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { Button } from '@/components/button';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { MemberGate } from '@/components/member-gate';
import { Screen } from '@/components/screen';
import { codeOf, getEarningsSetup } from '@/lib/backend';
import { useTheme } from '@/theme/use-theme';

import { title } from './earnings-gate';
import { StripeForm } from './stripe-form';

const later = () => router.dismissTo('/earnings');

/**
 * Stripe's own form (Figma 15.42 to 15.51 show its order). Closing it is not an answer: we ask Stripe, and
 * the page behind shows the real state.
 */
export function FormScreen() {
  return <MemberGate title={title}>{() => <Form />}</MemberGate>;
}

function Form() {
  const theme = useTheme();
  const client = useQueryClient();
  const [problem, setProblem] = useState<unknown>();
  const close = useMutation({
    networkMode: 'always',
    mutationFn: getEarningsSetup,
    onSuccess: (setup) => {
      client.setQueryData(['earnings'], setup);
      router.dismissTo(setup.state === 'ready' ? '/earnings/ready' : '/earnings');
    },
    onError: setProblem,
  });

  if (problem) {
    return <FormProblem code={codeOf(problem)} onTryAgain={() => setProblem(undefined)} />;
  }
  return (
    <Screen title={title} onBack={later}>
      <ActivityIndicator accessibilityLabel="Loading" size="large" color={theme.textSecondary} />
      {!close.isPending && <StripeForm onExit={() => close.mutate()} onProblem={setProblem} />}
    </Screen>
  );
}

/** Figma 15.49 and 15.56. */
function FormProblem({ code, onTryAgain }: { code: string; onTryAgain: () => void }) {
  const isOffline = code === 'offline';
  return (
    <Screen
      title={title}
      onBack={later}
      footer={
        <>
          <Button label="Try again" onPress={onTryAgain} />
          <Button look="quiet" label="Do it later" onPress={later} />
        </>
      }
    >
      <Heading
        title={isOffline ? 'You are offline' : 'The form could not load'}
        text={
          isOffline
            ? 'Please connect to the internet to continue the setup.'
            : 'This is a problem between BARTR and Stripe. It is not your mistake.'
        }
      />
      <InfoRow
        icon="checkCircle"
        title="Finished steps are saved"
        text="Only the step that you were writing must be filled in again."
      />
      <InfoRow
        icon="swap"
        title="BARTR still works"
        text="You can buy, borrow, give away and swap without cash."
      />
    </Screen>
  );
}
