import { appText, space } from '@bartr/design-tokens';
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
        The app runs. Designed screens come next.
      </Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', padding: space[24], gap: space[8] },
  title: { fontSize: appText.titleLg.size, lineHeight: appText.titleLg.lineHeight },
  body: { fontSize: appText.body.size, lineHeight: appText.body.lineHeight },
});
