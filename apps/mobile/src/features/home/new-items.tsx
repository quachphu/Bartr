import { space, type IconName } from '@bartr/design-tokens';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ChipGroup } from '@/components/chip-group';
import { EmptyState } from '@/components/empty-state';
import { ItemGrid } from '@/components/item-grid';
import { codeOf, type Filters } from '@/lib/backend';
import { problemWords } from '@/lib/problem-words';
import { useCanBorrow, useCanBuy, useFeed } from '@/lib/queries';
import { useTheme } from '@/theme/use-theme';

const ways: Record<string, Filters> = {
  All: {},
  Buy: { ways: ['sell'] },
  Swap: { ways: ['swap'] },
  Borrow: { ways: ['borrow'] },
  Free: { ways: ['gift'] },
};

const emptyWords: Record<string, { icon: IconName; title: string }> = {
  Buy: { icon: 'tag', title: 'No items to buy today' },
  Swap: { icon: 'swap', title: 'No items to swap today' },
  Borrow: { icon: 'borrow', title: 'No items to borrow today' },
  Free: { icon: 'gift', title: 'No free items today' },
};

/** The items of this campus, the newest first. */
export function NewItems({ isGuest }: { isGuest: boolean }) {
  const theme = useTheme();
  const [chosen, setChosen] = useState('All');
  const canBuy = useCanBuy();
  const canBorrow = useCanBorrow();
  const feed = useFeed(ways[chosen] ?? {});
  const items = feed.data?.pages.flatMap((page) => page.items) ?? [];
  const words = problemWords(feed.error ? codeOf(feed.error) : 'unknown');

  if (feed.data && items.length === 0 && chosen === 'All') return <NewCampus isGuest={isGuest} />;
  return (
    <>
      <ChipGroup
        single
        label="Show"
        options={Object.keys(ways).filter(
          (name) => (name !== 'Buy' || canBuy) && (name !== 'Borrow' || canBorrow),
        )}
        selected={[chosen]}
        onChange={([answer = 'All']) => setChosen(answer)}
      />
      <AppText kind="titleMd" heading>
        New on campus
      </AppText>
      {feed.data ? (
        items.length > 0 ? (
          <ItemGrid items={items} />
        ) : (
          <EmptyState
            {...(emptyWords[chosen] ?? emptyWords.Swap!)}
            text="New items appear here as soon as students share them."
            action="Show all items"
            onAction={() => setChosen('All')}
          />
        )
      ) : feed.error ? (
        <EmptyState
          icon={codeOf(feed.error) === 'offline' ? 'offline' : 'alert'}
          {...words}
          action="Try again"
          onAction={() => void feed.refetch()}
        />
      ) : (
        <View accessible accessibilityLabel="Loading" style={styles.loading}>
          <ActivityIndicator size="large" color={theme.textSecondary} />
        </View>
      )}
      {feed.hasNextPage && (
        <Button
          look="secondary"
          label="Show more items"
          loading={feed.isFetchingNextPage}
          onPress={() => void feed.fetchNextPage()}
        />
      )}
    </>
  );
}

/** Figma 2.12. */
function NewCampus({ isGuest }: { isGuest: boolean }) {
  return isGuest ? (
    <EmptyState
      icon="hanger"
      title="BARTR is new at your campus"
      text="The first items will appear here. Create an account to be one of the first members."
    />
  ) : (
    <EmptyState
      icon="hanger"
      title="BARTR is new at your campus"
      text="Be one of the first to share an item. It takes about one minute."
      action="List an item"
      onAction={() => router.push('/list')}
    />
  );
}

const styles = StyleSheet.create({
  loading: { minHeight: 240, alignItems: 'center', justifyContent: 'center', padding: space[24] },
});
