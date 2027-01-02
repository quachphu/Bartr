import { space } from '@bartr/design-tokens';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ProblemBanner } from '@/components/problem-banner';
import type { Preferences } from '@/lib/backend';
import { usePreferences } from '@/lib/queries';

export type Answers = (preferences: Preferences) => ReactNode;

/** A failed load here must not hide the rest of the page. */
export function SavedAnswers({ answers }: { answers: Answers }) {
  const preferences = usePreferences();
  if (preferences.data) return answers(preferences.data);
  if (!preferences.error) return <AppText color="textSecondary">Loading your answers</AppText>;
  return (
    <View style={styles.problem}>
      <ProblemBanner problem={preferences.error} />
      <Button small look="secondary" label="Try again" onPress={() => void preferences.refetch()} />
    </View>
  );
}

const styles = StyleSheet.create({ problem: { gap: space[12], paddingVertical: space[12] } });
