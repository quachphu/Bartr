import { space } from '@bartr/design-tokens';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { Icon } from './icon';

type PriceRowProps = {
  label: string;
  note?: string;
  amount: string;
  total?: boolean;
  /** Money that comes back. It is never shown like a cost. */
  hold?: boolean;
};

export function PriceRow({ label, note, amount, total = false, hold = false }: PriceRowProps) {
  const theme = useTheme();
  const kind = total ? 'bodyStrong' : 'body';
  return (
    <View
      accessible
      style={[styles.row, total && [styles.total, { borderColor: theme.borderStrong }]]}
    >
      <View style={styles.words}>
        <AppText kind={kind}>{label}</AppText>
        {note && (
          <AppText kind="caption" color="textSecondary">
            {note}
          </AppText>
        )}
      </View>
      {hold && <Icon name="refresh" size={20} color="textSecondary" />}
      <AppText kind={kind}>{amount}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space[16], paddingVertical: space[8] },
  total: { borderTopWidth: 1, paddingVertical: space[16] },
  words: { flex: 1, gap: space[2] },
});
