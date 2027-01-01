import { radius, space } from '@bartr/design-tokens';
import { useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { textStyles } from '@/theme/fonts';
import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { Icon } from './icon';

type TextFieldProps = Omit<TextInputProps, 'style' | 'onFocus' | 'onBlur'> & {
  label: string;
  help?: string;
  /** What is wrong and how to fix it. It replaces the help text. */
  problem?: string;
};

export function TextField({ label, help, problem, ...input }: TextFieldProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const edge = problem ? 'statusErrorText' : focused ? 'borderFocus' : 'borderDefault';

  return (
    <View style={styles.field}>
      <AppText kind="label">{label}</AppText>
      <View
        style={[
          styles.box,
          {
            backgroundColor: theme.bgSurface,
            borderColor: theme[edge],
            borderWidth: problem || focused ? 2 : 1,
          },
        ]}
      >
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={help}
          placeholderTextColor={theme.textSecondary}
          selectionColor={theme.borderFocus}
          {...input}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          // No line height: on iOS it moves the typed words away from the middle.
          style={[textStyles.body, styles.input, { color: theme.textPrimary }]}
        />
        {problem && <Icon name="alert" size={20} color="statusErrorText" />}
      </View>
      {problem ? (
        <View accessible accessibilityRole="alert" accessibilityLiveRegion="polite">
          <AppText kind="caption" color="statusErrorText">
            {problem}
          </AppText>
        </View>
      ) : (
        help && (
          <AppText kind="caption" color="textSecondary">
            {help}
          </AppText>
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: space[8] },
  box: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    borderRadius: radius.sm,
    paddingHorizontal: space[16],
  },
  input: {
    flex: 1,
    minWidth: 0,
    lineHeight: undefined,
    paddingVertical: space[12],
    outlineWidth: 0,
  },
});
