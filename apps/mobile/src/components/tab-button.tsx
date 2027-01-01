import { radius, space, type IconName } from '@bartr/design-tokens';
import { Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';

import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { Icon } from './icon';

export const appTabs = [
  { name: 'home', label: 'Home', icon: 'home' },
  { name: 'list', label: 'List', icon: 'camera' },
  { name: 'profile', label: 'Profile', icon: 'user' },
] as const satisfies readonly { name: string; label: string; icon: IconName }[];

type TabButtonProps = {
  label: string;
  icon: IconName;
  'aria-selected'?: boolean;
  onPress?: ((event: GestureResponderEvent) => void) | null;
};

export function TabButton({ label, icon, onPress, 'aria-selected': selected }: TabButtonProps) {
  const theme = useTheme();
  const color = selected ? 'textPrimary' : 'textSecondary';
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      aria-selected={selected === true}
      onPress={onPress ?? undefined}
      style={styles.tab}
    >
      <View style={[styles.line, selected && { backgroundColor: theme.actionAccent }]} />
      <Icon name={icon} color={color} />
      <AppText kind="tab" color={color} maxFontSizeMultiplier={1.3}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tab: { flex: 1, alignItems: 'center', gap: space[4] },
  line: { width: 24, height: 2, borderRadius: radius.full },
});
