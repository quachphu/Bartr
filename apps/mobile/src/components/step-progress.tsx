import { radius, space } from '@bartr/design-tokens';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';

export function StepProgress({ step, of }: { step: number; of: number }) {
  const theme = useTheme();
  return (
    <View style={styles.progress}>
      <View aria-hidden style={styles.bars}>
        {Array.from({ length: of }, (_, index) => (
          <View
            key={index}
            style={[
              styles.bar,
              { backgroundColor: theme[index < step ? 'actionPrimary' : 'borderSubtle'] },
            ]}
          />
        ))}
      </View>
      <AppText kind="caption" color="textSecondary">
        {`Step ${String(step)} of ${String(of)}`}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  progress: { gap: space[8] },
  bars: { flexDirection: 'row', gap: space[4] },
  bar: { flex: 1, height: 3, borderRadius: radius.full },
});
