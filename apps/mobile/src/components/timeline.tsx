import { radius, space } from '@bartr/design-tokens';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { Icon } from './icon';

export type TimelineStep = { title: string; text: string; state: 'done' | 'now' | 'next' };

/** What happens, in order. The dashed line is the part that has not happened yet. */
export function Timeline({ steps }: { steps: readonly TimelineStep[] }) {
  const theme = useTheme();
  return (
    <View style={styles.steps}>
      {steps.map(({ title, text, state }, index) => (
        <View key={title} accessible style={styles.step}>
          <View aria-hidden style={styles.rail}>
            <View
              style={[
                styles.mark,
                state === 'done' && { backgroundColor: theme.actionPrimary },
                state === 'now' && { backgroundColor: theme.actionAccent },
                state === 'next' && {
                  borderWidth: 1.5,
                  borderStyle: 'dashed',
                  borderColor: theme.borderStitch,
                },
              ]}
            >
              {state === 'done' && <Icon name="check" size={16} color="textInverse" />}
              {state === 'now' && (
                <View style={[styles.dot, { backgroundColor: theme.textInverse }]} />
              )}
            </View>
            {index < steps.length - 1 && (
              <View
                style={[
                  styles.line,
                  state === 'done'
                    ? { borderColor: theme.borderStrong }
                    : { borderColor: theme.borderStitch, borderStyle: 'dashed' },
                ]}
              />
            )}
          </View>
          <View style={styles.words}>
            <AppText kind="bodyStrong" color={state === 'next' ? 'textSecondary' : 'textPrimary'}>
              {title}
            </AppText>
            <AppText kind="bodySm" color="textSecondary">
              {text}
            </AppText>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  steps: { gap: space[4] },
  step: { flexDirection: 'row', gap: space[16] },
  rail: { width: 24, alignItems: 'center', gap: space[4] },
  mark: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 8, height: 8, borderRadius: radius.full },
  line: { flex: 1, minHeight: 16, width: 0, borderLeftWidth: 2 },
  words: { flex: 1, gap: space[2], paddingBottom: space[16] },
});
