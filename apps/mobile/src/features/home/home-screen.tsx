import { space } from '@bartr/design-tokens';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icon';
import { Logo } from '@/components/logo';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import type { Me, Preferences } from '@/lib/backend';
import { useMe, usePreferences } from '@/lib/queries';

/**
 * Figma 2.11 (guest) and 2.18 (first visit). Listings, search and saved items are not built yet, so their
 * parts are not on the screen: a button that does nothing is worse than no button.
 */
export function HomeScreen() {
  return (
    <QueryGate query={useMe()} back={false}>
      {(me) => <Home me={me} />}
    </QueryGate>
  );
}

function Home({ me }: { me: Me | null }) {
  const isGuest = me === null || me.state === 'new';
  return (
    <Screen
      aboveTabs
      header={
        <View style={styles.header}>
          <Logo />
          {isGuest && (
            <Button small label="Create an account" onPress={() => router.push('/join/age')} />
          )}
        </View>
      }
    >
      {me?.state === 'promises' && (
        <Card tinted>
          <AppText kind="titleSm" heading>
            One step is left
          </AppText>
          <AppText color="textSecondary">
            Please agree to our community promises to finish your account.
          </AppText>
          <Button label="Finish my account" onPress={() => router.push('/join/promises')} />
        </Card>
      )}
      {me?.state === 'active' && <GettingStarted />}
      <EmptyState
        icon="hanger"
        title="BARTR is new at your campus"
        text={
          isGuest
            ? 'The first items will appear here. Create an account to be one of the first members.'
            : 'The first items will appear here. Thank you for being one of the first members.'
        }
      />
    </Screen>
  );
}

const hasAnswers = ({ sizes, styles: liked, places, free_times }: Preferences) =>
  Object.keys(sizes).length + liked.length + places.length + free_times.length > 0;

/** Only steps that a student can do today. */
function GettingStarted() {
  const preferences = usePreferences().data;
  if (!preferences || hasAnswers(preferences)) return null;
  return (
    <Card tinted>
      <View style={styles.between}>
        <AppText kind="titleSm" heading>
          Getting started
        </AppText>
        <AppText kind="bodySmStrong" color="textSecondary">
          2 of 3
        </AppText>
      </View>
      {['Tour completed', 'School email verified'].map((done) => (
        <View key={done} accessible accessibilityLabel={`${done}, done`} style={styles.step}>
          <Icon name="checkCircle" color="statusSuccessText" />
          <AppText color="textSecondary">{done}</AppText>
        </View>
      ))}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Set your preferences"
        onPress={() => router.push('/preferences')}
        style={styles.step}
      >
        <Icon name="ruler" />
        <AppText kind="bodyStrong" style={styles.fill}>
          Set your preferences
        </AppText>
        <Icon name="chevronRight" size={20} />
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[8],
    minHeight: 56,
    paddingVertical: space[4],
    paddingHorizontal: space[20],
  },
  between: { flexDirection: 'row', justifyContent: 'space-between', gap: space[8] },
  step: { flexDirection: 'row', alignItems: 'center', gap: space[12], minHeight: 48 },
  fill: { flex: 1 },
});
