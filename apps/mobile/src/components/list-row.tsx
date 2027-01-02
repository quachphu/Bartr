import { radius, space, type IconName } from '@bartr/design-tokens';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { Icon } from './icon';

type RowProps = { title: string; detail?: string; icon: IconName };
type LinkRowProps = RowProps & {
  /** A short word or an amount at the end of the row. */
  value?: string;
  danger?: boolean;
  onPress: () => void;
};

function Words({ title, detail, danger }: Omit<RowProps, 'icon'> & { danger?: boolean }) {
  return (
    <View style={styles.words}>
      <AppText color={danger ? 'statusErrorText' : 'textPrimary'}>{title}</AppText>
      {detail && (
        <AppText kind="bodySm" color="textSecondary">
          {detail}
        </AppText>
      )}
    </View>
  );
}

const nameOf = ({ title, detail, value }: Omit<RowProps, 'icon'> & { value?: string }) =>
  [title, detail, value].filter(Boolean).join(', ');

/** A row that opens something. */
export function LinkRow({ danger = false, value, onPress, ...row }: LinkRowProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={nameOf({ ...row, value })}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { borderColor: theme.borderSubtle },
        pressed && { backgroundColor: theme.bgSecondary },
      ]}
    >
      <Icon name={row.icon} color={danger ? 'statusErrorText' : 'textPrimary'} />
      <Words {...row} danger={danger} />
      {value && (
        <AppText kind="bodySm" color="textSecondary">
          {value}
        </AppText>
      )}
      <Icon name="chevronRight" size={20} color={danger ? 'statusErrorText' : 'textSecondary'} />
    </Pressable>
  );
}

/** A fact that cannot be changed here. */
export function FactRow(row: RowProps) {
  const theme = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={nameOf(row)}
      style={[styles.row, { borderColor: theme.borderSubtle }]}
    >
      <Icon name={row.icon} />
      <Words {...row} />
    </View>
  );
}

/** A row that is on or off. The whole row can be pressed. */
export function SwitchRow({
  on,
  onChange,
  ...row
}: RowProps & { on: boolean; onChange: (on: boolean) => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={nameOf(row)}
      aria-checked={on}
      onPress={() => onChange(!on)}
      style={[styles.row, { borderColor: theme.borderSubtle }]}
    >
      <Icon name={row.icon} />
      <Words {...row} />
      <View
        style={[
          styles.track,
          on
            ? { backgroundColor: theme.actionPrimary, borderColor: theme.actionPrimary }
            : { backgroundColor: theme.bgSurface, borderColor: theme.borderDefault },
          on && styles.trackOn,
        ]}
      >
        <View
          style={[styles.knob, { backgroundColor: theme[on ? 'bgPrimary' : 'borderDefault'] }]}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    minHeight: 56,
    paddingVertical: space[12],
    borderBottomWidth: 1,
  },
  words: { flex: 1, gap: space[2] },
  track: {
    width: 52,
    height: 32,
    borderRadius: radius.full,
    borderWidth: 1,
    paddingHorizontal: 3,
    justifyContent: 'center',
  },
  trackOn: { alignItems: 'flex-end' },
  knob: { width: 24, height: 24, borderRadius: radius.full },
});
