import { radius, space, type IconName } from '@bartr/design-tokens';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { Icon } from './icon';
import { Photo } from './photo';

type OptionCardProps = {
  title: string;
  text?: string;
  icon?: IconName;
  /** The address of a picture, instead of the drawing. */
  photo?: string;
  selected: boolean;
  /** True when only one card of the group can be chosen. */
  single?: boolean;
  onPress: () => void;
};

export function OptionCard(props: OptionCardProps) {
  const { title, text, icon, photo, selected, single, onPress } = props;
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole={single ? 'radio' : 'checkbox'}
      accessibilityLabel={title}
      accessibilityHint={text}
      aria-checked={selected}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: theme[pressed ? 'bgTertiary' : 'bgSurface'],
          borderColor: theme[selected ? 'borderStrong' : 'borderSubtle'],
        },
        // The thicker edge grows to the inside, so nothing on the screen moves.
        selected ? { borderWidth: 2, padding: space[16] - 1 } : { borderWidth: 1 },
      ]}
    >
      {icon && <Icon name={icon} />}
      {photo && <Photo source={{ uri: photo }} width={56} />}
      <View style={styles.words}>
        <AppText kind="bodyStrong">{title}</AppText>
        {text && (
          <AppText kind="bodySm" color="textSecondary">
            {text}
          </AppText>
        )}
      </View>
      <View
        style={[
          styles.mark,
          selected
            ? { backgroundColor: theme.actionPrimary }
            : { borderWidth: 1, borderColor: theme.borderDefault },
        ]}
      >
        {selected && <Icon name="check" size={16} color="textInverse" />}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[16],
    padding: space[16],
    borderRadius: radius.sm,
  },
  words: { flex: 1, gap: space[2] },
  mark: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
