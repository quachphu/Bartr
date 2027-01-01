import { space } from '@bartr/design-tokens';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { Screen } from '@/components/screen';
import { enter } from '@/lib/enter';
import { useMe } from '@/lib/queries';

/** Figma 1.08. The account is finished here, so there is no step back into the sign-up form. */
export function IntroScreen() {
  const me = useMe().data;
  const name = me && me.state !== 'new' ? `, ${me.preferred_name}` : '';
  return (
    <Screen
      footer={
        <>
          <Button label="Begin" onPress={() => router.push('/preferences/sections')} />
          <Button look="quiet" label="Continue later" onPress={() => enter('/home')} />
        </>
      }
    >
      <Heading
        title={`Welcome${name}`}
        text="A few preferences help us show items that fit you and places that suit you. Every step is optional."
      />
      <View style={styles.steps}>
        <InfoRow
          icon="ruler"
          title="Your sizes"
          text="Shows items that fit first. Private to you"
        />
        <InfoRow icon="heart" title="Your style" text="Improves your suggestions" />
        <InfoRow
          icon="pin"
          title="Your campus locations"
          text="Suggests convenient meetup places"
        />
        <InfoRow
          icon="clock"
          title="Your availability"
          text="Suggests times that suit both students"
        />
        <InfoRow icon="lock" title="What others see" text="You decide" />
      </View>
      <AppText kind="bodySm" color="textSecondary">
        This takes about two minutes. You may stop at any time and continue later from your profile.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({ steps: { gap: space[16] } });
