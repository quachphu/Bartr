import { radius, space, type IconName } from '@bartr/design-tokens';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { Icon } from './icon';

type RowProps = { title: string; detail?: string; icon: IconName };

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

const nameOf = ({ title, detail }: Omit<RowProps, 'icon'>) =>
  detail ? `${title}, ${detail}` : title;

/** A row that opens something. */
export function LinkRow({
  danger = false,
  onPress,
  ...row
}: RowProps & { danger?: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={nameOf(row)}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { borderColor: theme.borderSubtle },
        pressed && { backgroundColor: theme.bgSecondary },
      ]}
    >
      <Icon name={row.icon} color={danger ? 'statusErrorText' : 'textPrimary'} />
      <Words {...row} danger={danger} />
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
      accessibilityState={{ checked: on }}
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
