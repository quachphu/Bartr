import { radius, space, type IconName } from '@bartr/design-tokens';
import { Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';

import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { Icon } from './icon';

export const appTabs = [
  { name: 'home', label: 'Home', icon: 'home' },
  { name: 'search', label: 'Search', icon: 'search' },
  { name: 'list', label: 'List', icon: 'camera' },
  { name: 'exchanges', label: 'Exchanges', icon: 'exchange' },
  { name: 'profile', label: 'Profile', icon: 'user' },
] as const satisfies readonly { name: string; label: string; icon: IconName }[];

type TabButtonProps = {
  label: string;
  icon: IconName;
  /** Something waits for the student there. */
  dot?: boolean;
  'aria-selected'?: boolean;
  onPress?: ((event: GestureResponderEvent) => void) | null;
};

export function TabButton(props: TabButtonProps) {
  const { label, icon, dot = false, onPress, 'aria-selected': selected } = props;
  const theme = useTheme();
  const color = selected ? 'textPrimary' : 'textSecondary';
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={dot ? `${label}, your answer is needed` : label}
      aria-selected={selected === true}
      onPress={onPress ?? undefined}
      style={styles.tab}
    >
      <View style={[styles.line, selected && { backgroundColor: theme.actionAccent }]} />
      {icon === 'camera' ? (
        // The most important action has its own color.
        <View style={[styles.main, { backgroundColor: theme.actionAccent }]}>
          <Icon name={icon} size={20} color="textInverse" />
        </View>
      ) : (
        <View>
          <Icon name={icon} color={color} />
          {dot && <View style={[styles.dot, { backgroundColor: theme.actionAccent }]} />}
        </View>
      )}
      <AppText kind="tab" color={color} maxFontSizeMultiplier={1.3}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tab: { flex: 1, alignItems: 'center', gap: space[4] },
  main: {
    width: 48,
    height: 32,
    marginVertical: -space[4],
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    position: 'absolute',
    top: -2,
    right: -4,
    width: 10,
    height: 10,
    borderRadius: radius.full,
  },
  line: { width: 24, height: 2, borderRadius: radius.full },
});
