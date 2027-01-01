import { minTouchTarget, radius, space } from '@bartr/design-tokens';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { CheckMark } from './check-mark';

type ChipGroupProps = {
  label: string;
  options: readonly string[];
  selected: readonly string[];
  onChange: (selected: string[]) => void;
  /** The most answers a student can choose. */
  max?: number;
  single?: boolean;
  help?: string;
  /** AI chose the answer. A press on it, or on another one, confirms. */
  toCheck?: boolean;
};

export function ChipGroup(props: ChipGroupProps) {
  const { label, options, selected, onChange, max, single, help, toCheck = false } = props;
  const theme = useTheme();
  const full = max !== undefined && selected.length >= max;
  const press = (option: string) => {
    if (single) onChange([option]);
    else if (selected.includes(option)) onChange(selected.filter((other) => other !== option));
    else onChange([...selected, option]);
  };

  return (
    <View style={styles.group}>
      <View style={styles.top}>
        <AppText kind="label">{label}</AppText>
        {toCheck && <CheckMark />}
      </View>
      <View
        accessibilityRole={single ? 'radiogroup' : undefined}
        accessibilityLabel={label}
        style={styles.chips}
      >
        {options.map((option) => {
          const on = selected.includes(option);
          const off = !on && full && !single;
          return (
            <Pressable
              key={option}
              accessibilityRole={single ? 'radio' : 'checkbox'}
              accessibilityLabel={option}
              accessibilityHint={on && toCheck ? 'Chosen by AI. Please confirm this.' : undefined}
              aria-checked={on}
              aria-disabled={off}
              disabled={off}
              onPress={() => press(option)}
              hitSlop={{ top: 2, bottom: 2 }}
              style={({ pressed }) => [
                styles.chip,
                { borderColor: theme[off ? 'borderSubtle' : 'borderDefault'] },
                pressed && { backgroundColor: theme.bgTertiary },
                on &&
                  (toCheck
                    ? [styles.stitched, { borderColor: theme.borderStitch }]
                    : { backgroundColor: theme.actionPrimary, borderColor: theme.actionPrimary }),
              ]}
            >
              <AppText
                kind="label"
                color={on && !toCheck ? 'textInverse' : off ? 'textDisabled' : 'textPrimary'}
              >
                {option}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      {help && (
        <AppText kind="caption" color="textSecondary">
          {help}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: space[12] },
  top: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: space[8] },
  stitched: { borderStyle: 'dashed', borderWidth: 1.5 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[8] },
  chip: {
    minHeight: minTouchTarget - 4,
    minWidth: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: space[16],
    paddingVertical: space[8],
  },
});
