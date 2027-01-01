import { space, type IconName } from '@bartr/design-tokens';
import { StyleSheet, View } from 'react-native';

import { AppText } from './app-text';
import { Icon } from './icon';

type InfoRowProps = { icon: IconName; title: string; text?: string };

/** A drawing with one or two lines that explain something. */
export function InfoRow({ icon, title, text }: InfoRowProps) {
  return (
    <View accessible style={styles.row}>
      <Icon name={icon} />
      <View style={styles.words}>
        <AppText kind="bodyStrong">{title}</AppText>
        {text && (
          <AppText kind="bodySm" color="textSecondary">
            {text}
          </AppText>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space[16] },
  words: { flex: 1, gap: space[2] },
});
