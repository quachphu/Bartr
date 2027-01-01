import { minTouchTarget, radius, space } from '@bartr/design-tokens';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { textStyles } from '@/theme/fonts';
import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { Icon } from './icon';

type SearchFieldProps = {
  label: string;
  /** The words that are searched now. */
  words?: string;
  onSearch: (words: string) => void;
};

/** A search starts with the search key of the keyboard. The cross empties the field. */
export function SearchField({ label, words = '', onSearch }: SearchFieldProps) {
  const theme = useTheme();
  const [typed, setTyped] = useState(words);
  const [focused, setFocused] = useState(false);
  return (
    <View
      style={[
        styles.box,
        {
          backgroundColor: theme.bgSurface,
          borderColor: theme[focused ? 'borderFocus' : 'borderDefault'],
          borderWidth: focused ? 2 : 1,
        },
      ]}
    >
      <Icon name="search" />
      <TextInput
        accessibilityLabel={label}
        placeholder={label}
        placeholderTextColor={theme.textSecondary}
        selectionColor={theme.borderFocus}
        value={typed}
        onChangeText={setTyped}
        onSubmitEditing={() => typed.trim() && onSearch(typed.trim())}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        returnKeyType="search"
        enterKeyHint="search"
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={60}
        style={[textStyles.body, styles.input, { color: theme.textPrimary }]}
      />
      {typed !== '' && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear the search"
          onPress={() => setTyped('')}
          style={styles.clear}
        >
          <Icon name="close" size={20} />
        </Pressable>
      )}
    </View>
  );
}

/** Looks like the field and opens the search. */
export function SearchLink({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        styles.box,
        { backgroundColor: theme.bgSurface, borderColor: theme.borderDefault, borderWidth: 1 },
      ]}
    >
      <Icon name="search" />
      <AppText color="textSecondary" style={styles.link}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    borderRadius: radius.sm,
    paddingLeft: space[16],
  },
  input: {
    flex: 1,
    minWidth: 0,
    lineHeight: undefined,
    paddingVertical: space[12],
    // Only browsers draw this second edge.
    outlineStyle: 'solid',
    outlineWidth: 0,
  },
  link: { flex: 1, paddingVertical: space[12] },
  clear: {
    width: minTouchTarget,
    height: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
