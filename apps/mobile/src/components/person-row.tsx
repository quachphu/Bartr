import { radius, space } from '@bartr/design-tokens';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Person } from '@/lib/backend';
import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { Icon } from './icon';

/** "Student, 9 exchanges". A new student is welcome, so it never says "0 exchanges". */
export const personWords = ({ exchanges, rating }: Person) =>
  exchanges === 0
    ? 'Student, new on BARTR'
    : `Student, ${String(exchanges)} ${exchanges === 1 ? 'exchange' : 'exchanges'}${rating ? `, ${rating} stars` : ''}`;

/** The other student. It opens the profile. */
export function PersonRow({ person }: { person: Person }) {
  const theme = useTheme();
  const { preferred_name: name, username } = person;
  const words = personWords(person);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${words}`}
      disabled={username === null}
      onPress={() => router.push(`/students/${username ?? ''}`)}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
        pressed && { backgroundColor: theme.bgSecondary },
      ]}
    >
      <View aria-hidden style={[styles.avatar, { backgroundColor: theme.bgTertiary }]}>
        <AppText kind="titleSm" maxFontSizeMultiplier={1.3}>
          {name.slice(0, 1).toUpperCase()}
        </AppText>
      </View>
      <View style={styles.words}>
        <AppText kind="bodyStrong">{name}</AppText>
        <AppText kind="bodySm" color="textSecondary">
          {words}
        </AppText>
      </View>
      {username !== null && <Icon name="chevronRight" size={20} color="textSecondary" />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    padding: space[12],
    borderWidth: 1,
    borderRadius: radius.md,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  words: { flex: 1, gap: space[2] },
});
