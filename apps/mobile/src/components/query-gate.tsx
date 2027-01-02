import type { UseQueryResult } from '@tanstack/react-query';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { codeOf } from '@/lib/backend';
import { enter } from '@/lib/enter';
import { goBack } from '@/lib/go-back';
import { problemWords } from '@/lib/problem-words';
import { useTheme } from '@/theme/use-theme';

import { EmptyState } from './empty-state';
import { Screen } from './screen';

type QueryGateProps<Data> = {
  query: UseQueryResult<Data>;
  children: (data: Data) => ReactNode;
  title?: string;
  /** False on a first screen, where no step back exists. */
  back?: boolean;
};

/** Loading, offline and error look the same on every screen. The content starts only with real data. */
export function QueryGate<Data>({ query, children, title, back = true }: QueryGateProps<Data>) {
  const theme = useTheme();
  if (query.data !== undefined) return children(query.data);

  const code = query.error ? codeOf(query.error) : undefined;
  const { title: what, text } = problemWords(code ?? 'unknown');
  return (
    <Screen title={title} onBack={back ? goBack : undefined}>
      {code === undefined ? (
        <View accessible accessibilityLabel="Loading" style={styles.loading}>
          <ActivityIndicator size="large" color={theme.textSecondary} />
        </View>
      ) : code === 'signed_out' ? (
        <EmptyState
          icon="lock"
          title={what}
          text={text}
          action="Log in"
          onAction={() => enter('/login')}
        />
      ) : (
        <EmptyState
          icon={code === 'offline' ? 'offline' : 'alert'}
          title={what}
          text={text}
          action="Try again"
          onAction={() => void query.refetch()}
          // Figma 18.02. Help is on the phone, so it opens also when our service does not answer.
          more={
            code === 'offline'
              ? undefined
              : { label: 'Get help', onPress: () => router.push('/help') }
          }
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 240 },
});
