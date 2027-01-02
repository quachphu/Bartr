import { space } from '@bartr/design-tokens';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from './icon';

const five = [1, 2, 3, 4, 5];
const words = (count: number) => `${String(count)} ${count === 1 ? 'star' : 'stars'}`;

/** The stars of a review that somebody wrote. */
export function Stars({ count }: { count: number }) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${words(count)} of 5`}
      style={styles.small}
    >
      {five.map((one) => (
        <Icon key={one} name={one <= count ? 'starFilled' : 'star'} size={16} color="textAccent" />
      ))}
    </View>
  );
}

type StarChoiceProps = { count: number; onChange: (count: number) => void };
export function StarChoice({ count, onChange }: StarChoiceProps) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Stars" style={styles.choice}>
      {five.map((one) => (
        <Pressable
          key={one}
          accessibilityRole="radio"
          accessibilityLabel={words(one)}
          aria-checked={one === count}
          onPress={() => onChange(one)}
          style={styles.star}
        >
          <Icon name={one <= count ? 'starFilled' : 'star'} size={40} color="textAccent" />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  small: { flexDirection: 'row', gap: space[2] },
  choice: { flexDirection: 'row', justifyContent: 'center', gap: space[8] },
  star: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
