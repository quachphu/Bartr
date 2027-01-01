import { space, type IconName } from '@bartr/design-tokens';
import { StyleSheet, View } from 'react-native';

import { AppText } from './app-text';
import { Seal } from './seal';

type HeadingProps = {
  title: string;
  text?: string;
  /** Something is finished: a round mark, and the words in the middle. */
  done?: IconName;
};

export function Heading({ title, text, done }: HeadingProps) {
  return (
    <View style={[styles.heading, done && styles.done]}>
      {done && <Seal done icon={done} />}
      <AppText kind="titleLg" heading style={done && styles.centered}>
        {title}
      </AppText>
      {text && (
        <AppText color="textSecondary" style={done && styles.centered}>
          {text}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { gap: space[8] },
  done: { alignItems: 'center', gap: space[12] },
  centered: { textAlign: 'center' },
});
