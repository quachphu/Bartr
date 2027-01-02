import { radius, space } from '@bartr/design-tokens';
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icon';
import { Photo } from '@/components/photo';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { photoUrl } from '@/lib/backend';
import { dealGroups, type DealRow } from '@/lib/exchange-words';
import { useMe, useMyExchanges } from '@/lib/queries';
import { useTheme } from '@/theme/use-theme';

const groups = [
  ['needsYou', 'Your answer is needed'],
  ['active', 'Active'],
  ['finished', 'Finished'],
] as const;

/** Figma 13.01 and 13.06. */
export function ExchangesScreen() {
  const isMember = useMe().data?.state === 'active';
  const exchanges = useMyExchanges(isMember);
  if (!isMember) {
    return (
      <Screen aboveTabs>
        <Title />
        <EmptyState
          icon="exchange"
          title="Your exchanges appear here"
          text="Create an account to swap with other students, or to receive free items."
          action="Create an account"
          onAction={() => router.push('/join/age')}
        />
      </Screen>
    );
  }
  return (
    <QueryGate query={exchanges} back={false}>
      {(data) => {
        const rows = dealGroups(data);
        const isEmpty = groups.every(([group]) => rows[group].length === 0);
        return (
          <Screen aboveTabs>
            <Title />
            {isEmpty && (
              <EmptyState
                icon="exchange"
                title="No exchanges yet"
                text="When you send or receive an offer, every step appears here."
                action="Browse items"
                onAction={() => router.navigate('/home')}
              />
            )}
            {groups.map(
              ([group, name]) =>
                rows[group].length > 0 && (
                  <View key={group} style={styles.group}>
                    <AppText kind="titleSm" heading>
                      {name}
                    </AppText>
                    {rows[group].map((row) => (
                      <Row key={row.key} row={row} isUrgent={group === 'needsYou'} />
                    ))}
                  </View>
                ),
            )}
          </Screen>
        );
      }}
    </QueryGate>
  );
}

const Title = () => (
  <AppText kind="titleLg" heading>
    Exchanges
  </AppText>
);

function Row({ row, isUrgent }: { row: DealRow; isUrgent: boolean }) {
  const theme = useTheme();
  const { title, text, photo, place } = row;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${text}`}
      onPress={() => router.push(place as Href)}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: theme[pressed ? 'bgTertiary' : 'bgSurface'],
          borderColor: theme[isUrgent ? 'borderStrong' : 'borderSubtle'],
        },
      ]}
    >
      {photo && <Photo source={{ uri: photoUrl(photo) }} width={56} />}
      <View style={styles.words}>
        <AppText kind="bodyStrong">{title}</AppText>
        <AppText kind="bodySm" color="textSecondary">
          {text}
        </AppText>
      </View>
      <Icon name="chevronRight" size={20} color="textSecondary" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { gap: space[12] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    padding: space[12],
    borderWidth: 1,
    borderRadius: radius.md,
  },
  words: { flex: 1, gap: space[2] },
});
