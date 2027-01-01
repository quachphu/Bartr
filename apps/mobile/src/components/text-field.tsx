import { radius, space } from '@bartr/design-tokens';
import { useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { textStyles } from '@/theme/fonts';
import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { CheckMark } from './check-mark';
import { Icon } from './icon';

type TextFieldProps = Omit<TextInputProps, 'style' | 'onFocus' | 'onBlur'> & {
  label: string;
  help?: string;
  /** What is wrong and how to fix it. It replaces the help text. */
  problem?: string;
  /** A sign in front of the typed words that belongs to all answers, such as @. */
  before?: string;
  /** AI filled it in. The edge is stitched until the student opens the field. */
  toCheck?: boolean;
  onOpen?: () => void;
};

export function TextField(props: TextFieldProps) {
  const { label, help, problem, before, toCheck = false, onOpen, ...input } = props;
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
          toCheck && { borderColor: theme.borderStitch, borderStyle: 'dashed', borderWidth: 1.5 },
          input.multiline && styles.tall,
        ]}
      >
        {before && (
          <View aria-hidden>
            <AppText color="textSecondary">{before}</AppText>
          </View>
        )}
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={toCheck ? 'Filled in by AI. Please check this.' : help}
          placeholderTextColor={theme.textSecondary}
          selectionColor={theme.borderFocus}
          {...input}
          onFocus={() => {
            setFocused(true);
            onOpen?.();
          }}
          onBlur={() => setFocused(false)}
          // No line height: on iOS it moves the typed words away from the middle.
          style={[textStyles.body, styles.input, { color: theme.textPrimary }]}
        />
        {toCheck && (
          <View style={input.multiline && styles.topMark}>
            <CheckMark />
          </View>
        )}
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
  topMark: { paddingTop: space[12] },
  tall: { minHeight: 112, alignItems: 'flex-start' },
  field: { gap: space[8] },
  box: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[4],
    borderRadius: radius.sm,
    paddingHorizontal: space[16],
  },
  input: {
    flex: 1,
    minWidth: 0,
    lineHeight: undefined,
    paddingVertical: space[12],
    // Only browsers draw this second edge.
    outlineStyle: 'solid',
    outlineWidth: 0,
  },
});
