import { minTouchTarget, radius, space } from '@bartr/design-tokens';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';

type ChipGroupProps = {
  label: string;
  options: readonly string[];
  selected: readonly string[];
  onChange: (selected: string[]) => void;
  /** The most answers a student can choose. */
  max?: number;
  single?: boolean;
};

export function ChipGroup({ label, options, selected, onChange, max, single }: ChipGroupProps) {
  const theme = useTheme();
  const full = max !== undefined && selected.length >= max;
  const press = (option: string) => {
    if (single) onChange([option]);
    else if (selected.includes(option)) onChange(selected.filter((other) => other !== option));
    else onChange([...selected, option]);
  };

  return (
    <View style={styles.group}>
      <AppText kind="label">{label}</AppText>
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
              aria-checked={on}
              aria-disabled={off}
              disabled={off}
              onPress={() => press(option)}
              hitSlop={{ top: 2, bottom: 2 }}
              style={({ pressed }) => [
                styles.chip,
                { borderColor: theme[off ? 'borderSubtle' : 'borderDefault'] },
                pressed && { backgroundColor: theme.bgTertiary },
                on && { backgroundColor: theme.actionPrimary, borderColor: theme.actionPrimary },
              ]}
            >
              <AppText
                kind="label"
                color={on ? 'textInverse' : off ? 'textDisabled' : 'textPrimary'}
              >
                {option}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: space[12] },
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
