import { spacing } from '@bartr/design-tokens';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/use-theme';

/** Setup check only. The first designed screen replaces this file. */
export default function SetupScreen() {
  const theme = useTheme();

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.bgPrimary }]}>
      <Text accessibilityRole="header" style={[styles.title, { color: theme.textPrimary }]}>
        BARTR
      </Text>
      <Text style={[styles.body, { color: theme.textSecondary }]}>
        The app runs. Screens come after the Figma design.
      </Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', padding: spacing.lg, gap: spacing.xs },
  title: { fontSize: 28, fontWeight: '700' },
  body: { fontSize: 17, lineHeight: 24 },
});
