import { space } from '@bartr/design-tokens';
import { router } from 'expo-router';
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

import { useAccountDraft } from './account-draft';

/** Figma 1.01. We never ask for a birthday. */
export function AgeScreen() {
  const [, change] = useAccountDraft();
  const [answer, setAnswer] = useState<'yes' | 'no'>();
  const me = useMe();

  const next = () => {
    change({ over18: answer === 'yes' });
    if (answer === 'no') router.push('/join/not-yet');
    // Somebody who already typed the right code does not need a second one.
    else router.push(me.data?.state === 'new' ? '/join/name' : '/join/email');
  };

  return (
    <Screen onBack={goBack} footer={<Button label="Continue" disabled={!answer} onPress={next} />}>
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

/** Figma 1.32. */
export function NotYetScreen() {
  return (
    <Screen onClose={() => enter('/welcome')}>
      <EmptyState
        icon="clock"
        title="Thank you for your honesty"
        text="BARTR is available from the age of 18. We have not saved any information about you, and you are welcome to join us later."
        action="Return to the start"
        onAction={() => enter('/welcome')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({ choices: { gap: space[12] } });
