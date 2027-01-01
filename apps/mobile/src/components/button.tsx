import { minTouchTarget, radius, space, type ColorName } from '@bartr/design-tokens';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';

type Look = 'primary' | 'secondary' | 'quiet' | 'danger';
type ButtonProps = {
  label: string;
  /** A link inside the page, to something to read. */
  underlined?: boolean;
  onPress: () => void;
  look?: Look;
  small?: boolean;
  disabled?: boolean;
  loading?: boolean;
};

const words: Record<Look, ColorName> = {
  primary: 'textInverse',
  secondary: 'textPrimary',
  quiet: 'textAccent',
  danger: 'statusErrorText',
};
const edges: Record<Look, ColorName | undefined> = {
  primary: undefined,
  secondary: 'borderStrong',
  quiet: undefined,
  danger: 'statusErrorText',
};

export function Button({
  label,
  onPress,
  look = 'primary',
  small = false,
  underlined = false,
  disabled = false,
  loading = false,
}: ButtonProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const off = disabled || loading;
  const edge = edges[look];
  const background = (pressed: boolean) => {
    if (look !== 'primary') return pressed ? theme.bgTertiary : 'transparent';
    if (disabled) return theme.actionDisabled;
    return pressed ? theme.actionPrimaryPressed : theme.actionPrimary;
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={off}
      aria-busy={loading}
      disabled={off}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      // A small button looks 44 high, and can be pressed in a 48 high area.
      hitSlop={small ? { top: 2, bottom: 2 } : undefined}
      style={({ pressed }) => [
        styles.button,
        small ? styles.small : styles.large,
        // Words without a box start where the text above starts.
        small && look === 'quiet' && { marginLeft: -space[16] },
        { backgroundColor: background(pressed) },
        edge && { borderWidth: 1, borderColor: theme[disabled ? 'borderSubtle' : edge] },
        focused && { outlineWidth: 3, outlineColor: theme.borderFocus, outlineOffset: 2 },
      ]}
    >
      {loading && (
        <View aria-hidden>
          <ActivityIndicator size="small" color={theme[words[look]]} />
        </View>
      )}
      <AppText
        kind="button"
        color={disabled ? 'textSecondary' : words[look]}
        style={[styles.label, underlined && styles.underlined]}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[8],
    borderRadius: radius.sm,
    paddingVertical: space[8],
  },
  large: { minHeight: 52, paddingHorizontal: space[24] },
  small: { minHeight: minTouchTarget - 4, paddingHorizontal: space[16], alignSelf: 'flex-start' },
  label: { textAlign: 'center', flexShrink: 1 },
  underlined: { textDecorationLine: 'underline' },
});
