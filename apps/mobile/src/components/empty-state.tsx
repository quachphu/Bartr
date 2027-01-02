import { space, type IconName } from '@bartr/design-tokens';
import { StyleSheet, View } from 'react-native';

import { AppText } from './app-text';
import { Button } from './button';
import { Seal } from './seal';

type EmptyStateProps = {
  icon: IconName;
  title: string;
  text: string;
  action?: string;
  onAction?: () => void;
  /** A second, quiet way. */
  more?: { label: string; onPress: () => void };
};

/** Says why nothing is here and what to do next. */
export function EmptyState({ icon, title, text, action, onAction, more }: EmptyStateProps) {
  return (
    <View style={styles.empty}>
      <Seal icon={icon} />
      <View style={styles.words}>
        <AppText kind="titleMd" heading style={styles.centered}>
          {title}
        </AppText>
        <AppText color="textSecondary" style={styles.centered}>
          {text}
        </AppText>
      </View>
      {action && onAction && <Button label={action} onPress={onAction} />}
      {more && <Button look="quiet" {...more} />}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[24],
    padding: space[24],
    paddingVertical: space[32],
  },
  words: { gap: space[8] },
  centered: { textAlign: 'center' },
});
