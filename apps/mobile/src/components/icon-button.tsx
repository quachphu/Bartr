import { minTouchTarget, radius, type IconName } from '@bartr/design-tokens';
import { Pressable, StyleSheet } from 'react-native';

import { useTheme } from '@/theme/use-theme';

import { Icon } from './icon';

type IconButtonProps = {
  label: string;
  icon: IconName;
  onPress: () => void;
  /** `camera` is on the dark camera screen. `photo` is a round button over a picture. */
  on?: 'page' | 'camera' | 'photo';
};

export function IconButton({ label, icon, onPress, on = 'page' }: IconButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        on === 'photo' && { backgroundColor: theme.bgPrimary },
        pressed && (on === 'camera' ? styles.pressed : { backgroundColor: theme.bgTertiary }),
      ]}
    >
      <Icon name={icon} color={on === 'camera' ? 'textOnPhoto' : 'textPrimary'} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.6 },
  button: {
    width: minTouchTarget,
    height: minTouchTarget,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
