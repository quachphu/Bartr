import { space } from '@bartr/design-tokens';
import { StyleSheet, View } from 'react-native';

import { AppText } from './app-text';
import { Icon } from './icon';

/** The small sign on a field that AI filled in. */
export function CheckMark() {
  return (
    <View aria-hidden style={styles.check}>
      <Icon name="needle" size={16} />
      <AppText kind="bodySmStrong">Check this</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  check: { flexDirection: 'row', alignItems: 'center', gap: space[4] },
});
