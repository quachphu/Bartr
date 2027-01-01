import { minTouchTarget, radius, type IconName } from '@bartr/design-tokens';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

import { Icon } from './icon';

type IconButtonProps = {
  label: string;
  icon: IconName;
  onPress: () => void;
  /** `camera` is on the dark camera screen. `photo` is a round button over a picture. */
  on?: 'page' | 'camera' | 'photo';
  /** For a button that stays on, such as the heart of a saved item. */
  pressed?: boolean;
  /** Something new waits behind the button. The label says it in words. */
  dot?: boolean;
};

export function IconButton(props: IconButtonProps) {
  const { label, icon, onPress, on = 'page', pressed: isOn, dot } = props;
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-pressed={isOn}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        on === 'photo' && { backgroundColor: theme.bgPrimary },
        pressed && (on === 'camera' ? styles.pressed : { backgroundColor: theme.bgTertiary }),
      ]}
    >
      <Icon
        name={icon}
        color={on === 'camera' ? 'textOnPhoto' : isOn ? 'textAccent' : 'textPrimary'}
      />
      {dot && <View style={[styles.dot, { backgroundColor: theme.actionAccent }]} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.6 },
  dot: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 10,
    height: 10,
    borderRadius: radius.full,
  },
  button: {
    width: minTouchTarget,
    height: minTouchTarget,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
