import { minTouchTarget, radius, space } from '@bartr/design-tokens';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { Icon } from './icon';

type CheckboxRowProps = {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  missing?: boolean;
};

export function CheckboxRow({ label, checked, onChange, missing = false }: CheckboxRowProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      style={styles.row}
    >
      <View
        style={[
          styles.box,
          checked
            ? { backgroundColor: theme.actionPrimary }
            : {
                backgroundColor: theme.bgSurface,
                borderWidth: missing ? 2 : 1,
                borderColor: theme[missing ? 'statusErrorText' : 'borderDefault'],
              },
        ]}
      >
        {checked && <Icon name="check" size={16} color="textInverse" />}
      </View>
      <AppText kind="bodySm" style={styles.label}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: space[12],
    minHeight: minTouchTarget,
    paddingVertical: space[12],
  },
  box: {
    width: 24,
    height: 24,
    borderRadius: radius.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { flex: 1 },
});
