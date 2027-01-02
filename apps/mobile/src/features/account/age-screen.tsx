import { space } from '@bartr/design-tokens';
import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Heading } from '@/components/heading';
import { OptionCard } from '@/components/option-card';
import { Screen } from '@/components/screen';
import { enter } from '@/lib/enter';
import { goBack } from '@/lib/go-back';
import { useMe } from '@/lib/queries';
import { askStoreAge } from '@/lib/store-age';

import { useAccountDraft } from './account-draft';

/** Figma 1.01. We never ask for a birthday. */
export function AgeScreen() {
  const [, change] = useAccountDraft();
  const [answer, setAnswer] = useState<'yes' | 'no'>();
  const me = useMe();

  const check = useMutation({ networkMode: 'always', mutationFn: askStoreAge });

  const next = async () => {
    const age = answer === 'yes' ? await check.mutateAsync() : 'no';
    const isAdult = age === 'adult' || age === 'unknown';
    change({ over18: isAdult });
    if (age === 'no') router.push('/join/not-yet');
    else if (!isAdult) router.push(`/join/not-yet?store=${age}`);
    // Somebody who already typed the right code does not need a second one.
    else router.push(me.data?.state === 'new' ? '/join/name' : '/join/email');
  };

  return (
    <Screen
      onBack={goBack}
      footer={
        <Button
          label="Continue"
          disabled={!answer}
          loading={check.isPending}
          onPress={() => void next()}
        />
      }
    >
      <Heading
        title="Please confirm your age"
        text="BARTR is available to students who are 18 or older. We do not ask for your date of birth."
      />
      <View accessibilityRole="radiogroup" style={styles.choices}>
        <OptionCard
          single
          icon="user"
          title="I am 18 or older"
          text="You can continue to your school email"
          selected={answer === 'yes'}
          onPress={() => setAnswer('yes')}
        />
        <OptionCard
          single
          icon="clock"
          title="I am under 18"
          text="We will explain your options"
          selected={answer === 'no'}
          onPress={() => setAnswer('no')}
        />
      </View>
    </Screen>
  );
}

const reasons = {
  own: {
    title: 'Thank you for your honesty',
    text: 'BARTR is available from the age of 18. We have not saved any information about you, and you are welcome to join us later.',
  },
  under: {
    title: 'BARTR is available from the age of 18',
    text: 'The Apple or Google account on this phone says that you are under 18. If this is not correct, please change it there and try again. We have not saved any information about you.',
  },
  verify: {
    title: 'Google needs to confirm your age',
    text: 'Please open Google Play on this phone, confirm your age there and try again. We have not saved any information about you.',
  },
};

/** Figma 1.32. The same page explains an answer of the store. */
export function NotYetScreen() {
  const { store } = useLocalSearchParams<{ store?: string }>();
  return (
    <Screen onClose={() => enter('/welcome')}>
      <EmptyState
        icon="clock"
        {...reasons[store === 'under' || store === 'verify' ? store : 'own']}
        action="Return to the start"
        onAction={() => enter('/welcome')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({ choices: { gap: space[12] } });
