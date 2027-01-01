import { space } from '@bartr/design-tokens';
import { StyleSheet, View } from 'react-native';

import { AppText } from './app-text';

export function Heading({ title, text }: { title: string; text?: string }) {
  return (
    <View style={styles.heading}>
      <AppText kind="titleLg" heading>
        {title}
      </AppText>
      {text && <AppText color="textSecondary">{text}</AppText>}
    </View>
  );
}

const styles = StyleSheet.create({ heading: { gap: space[8] } });
