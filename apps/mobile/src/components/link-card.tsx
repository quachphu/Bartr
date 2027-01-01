import { radius, space, type IconName } from '@bartr/design-tokens';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { Icon } from './icon';

type LinkCardProps = { title: string; text: string; icon: IconName; onPress: () => void };

/** A framed choice that opens its own page. */
export function LinkCard({ title, text, icon, onPress }: LinkCardProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={text}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: theme[pressed ? 'bgTertiary' : 'bgSurface'],
          borderColor: theme.borderDefault,
        },
      ]}
    >
      <Icon name={icon} />
      <View style={styles.words}>
        <AppText kind="bodyStrong">{title}</AppText>
        <AppText kind="bodySm" color="textSecondary">
          {text}
        </AppText>
      </View>
      <Icon name="chevronRight" size={20} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[16],
    padding: space[16],
    borderWidth: 1,
    borderRadius: radius.sm,
  },
  words: { flex: 1, gap: space[2] },
});
