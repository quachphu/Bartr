import { space } from '@bartr/design-tokens';
import { StyleSheet } from 'react-native';

import { timerWords } from '@/lib/exchange-words';
import { useSecondsUntil } from '@/lib/use-clock';

import { AppText } from './app-text';
import { Button } from './button';

const waitBeforeNewCodeMs = 60_000;

type NewCodeProps = { sentAt: number; loading: boolean; onPress: () => void };

/** A new code is possible one minute after the last one. */
export function NewCode({ sentAt, loading, onPress }: NewCodeProps) {
  const seconds = useSecondsUntil(sentAt + waitBeforeNewCodeMs);
  if (seconds === 0) {
    return (
      <Button small look="quiet" label="Send a new code" loading={loading} onPress={onPress} />
    );
  }
  return (
    <AppText kind="bodySm" color="textSecondary" style={styles.wait}>
      {`New code in ${timerWords(seconds)}`}
    </AppText>
  );
}

const styles = StyleSheet.create({
  wait: { paddingVertical: space[12] },
});
