import { radius, space } from '@bartr/design-tokens';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

/** A framed group. `tinted` is for a part that the student can try or work on. */
export function Card({ children, tinted = false }: { children: ReactNode; tinted?: boolean }) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.card,
        tinted
          ? { backgroundColor: theme.bgSecondary }
          : { backgroundColor: theme.bgSurface, borderWidth: 1, borderColor: theme.borderSubtle },
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.md, padding: space[16], gap: space[12] },
});
