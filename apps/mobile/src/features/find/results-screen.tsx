import { minTouchTarget, radius, space } from '@bartr/design-tokens';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icon';
import { ItemGrid } from '@/components/item-grid';
import { LinkRow } from '@/components/list-row';
import { OptionCard } from '@/components/option-card';
import { ProblemBanner } from '@/components/problem-banner';
import { Screen } from '@/components/screen';
import { SearchField } from '@/components/search-field';
import { Sheet } from '@/components/sheet';
import { codeOf, saveSearch, type Filters } from '@/lib/backend';
import { chosenFilters, countWords, filtersFrom, searchName, searchTitle } from '@/lib/filters';
import { goBack } from '@/lib/go-back';
import { problemWords } from '@/lib/problem-words';
import { searchesKey, useFeed, useMe, useSearches } from '@/lib/queries';
import { rememberSearch } from '@/lib/recent-searches';
import { useTheme } from '@/theme/use-theme';

import { FilterSheet } from './filter-sheet';

const sorts = { newest: 'Newest first', my_sizes: 'Best match for my sizes' } as const;

/** Figma 2.03, 2.06, 2.15 and the same pages for each type and way. */
export function ResultsScreen({ address }: { address: string | undefined }) {
  const theme = useTheme();
  const [filters, setFilters] = useState(() => filtersFrom(address));
  const [open, setOpen] = useState<'filters' | 'sort'>();
  const isMember = useMe().data?.state === 'active';
  const feed = useFeed(filters);
  const items = feed.data?.pages.flatMap((page) => page.items) ?? [];
  const code = feed.error ? codeOf(feed.error) : undefined;
  const chosen = chosenFilters(filters);
  const sort = filters.sort ?? 'newest';

  return (
    <Screen title={filters.words ? 'Search' : searchTitle(filters)} onBack={goBack}>
      {filters.words !== undefined && (
        <SearchField
          label="Search clothes"
          words={filters.words}
          onSearch={(words) => {
            rememberSearch(words);
            setFilters({ ...filters, words });
          }}
        />
      )}
      <View style={styles.line}>
        <AppText kind="bodySm" color="textSecondary" accessibilityLiveRegion="polite">
          {feed.data ? countWords(feed.data.pages[0]?.count ?? 0) : ' '}
        </AppText>
        <View style={styles.choices}>
          {isMember && (
            <Button small look="quiet" underlined label="Sort" onPress={() => setOpen('sort')} />
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={chosen > 0 ? `Filters: ${String(chosen)}` : 'Filters'}
            onPress={() => setOpen('filters')}
            style={({ pressed }) => [
              styles.filter,
              { borderColor: theme.borderStrong },
              pressed && { backgroundColor: theme.bgTertiary },
            ]}
          >
            <Icon name="filter" size={20} />
            <AppText kind="button">{chosen > 0 ? `Filters: ${String(chosen)}` : 'Filters'}</AppText>
          </Pressable>
        </View>
      </View>

      {feed.data === undefined ? (
        code === undefined ? (
          <View accessible accessibilityLabel="Loading" style={styles.loading}>
            <ActivityIndicator size="large" color={theme.textSecondary} />
          </View>
        ) : (
          <EmptyState
            icon={code === 'offline' ? 'offline' : 'alert'}
            {...problemWords(code)}
            action="Try again"
            onAction={() => void feed.refetch()}
          />
        )
      ) : items.length > 0 ? (
        <ItemGrid items={items} />
      ) : (
        <NothingFound isMember={isMember} />
      )}
      {feed.hasNextPage && (
        <Button
          look="secondary"
          label="Show more items"
          loading={feed.isFetchingNextPage}
          onPress={() => void feed.fetchNextPage()}
        />
      )}
      {isMember && feed.data && <SaveSearch filters={filters} />}

      {open === 'filters' && (
        <FilterSheet
          filters={filters}
          isMember={isMember}
          onClose={() => setOpen(undefined)}
          onChange={(next) => {
            setFilters(next);
            setOpen(undefined);
          }}
        />
      )}
      <Sheet visible={open === 'sort'} title="Sort by" onClose={() => setOpen(undefined)}>
        {(['newest', 'my_sizes'] as const).map((answer) => (
          <OptionCard
            key={answer}
            single
            icon={answer === 'newest' ? 'clock' : 'ruler'}
            title={sorts[answer]}
            selected={sort === answer}
            onPress={() => {
              setFilters({ ...filters, sort: answer });
              setOpen(undefined);
            }}
          />
        ))}
      </Sheet>
    </Screen>
  );
}

function NothingFound({ isMember }: { isMember: boolean }) {
  return isMember ? (
    <EmptyState
      icon="search"
      title="No items found yet"
      text="Save this search, and we will inform you when a matching item is added."
    />
  ) : (
    <EmptyState
      icon="search"
      title="No items found yet"
      text="Create an account, and we will inform you when a matching item is added."
      action="Create an account"
      onAction={() => router.push('/join/age')}
    />
  );
}

/** The order is not a part of a saved search. A page that shows everything cannot be saved. */
function SaveSearch({ filters }: { filters: Filters }) {
  const client = useQueryClient();
  const searches = useSearches().data ?? [];
  const save = useMutation({
    mutationFn: () => saveSearch(filters),
    onSuccess: (saved) => client.setQueryData(searchesKey, saved),
  });
  const name = searchName(filters);
  if (name === '') return null;
  if (searches.some((search) => searchName(search.filters) === name)) {
    return (
      <LinkRow
        icon="checkCircle"
        title="This search is saved"
        detail="We will inform you about new items"
        onPress={() => router.push('/saved/searches')}
      />
    );
  }
  return (
    <>
      <ProblemBanner problem={save.error} />
      <Button
        look="secondary"
        label="Save this search"
        loading={save.isPending}
        onPress={() => save.mutate()}
      />
    </>
  );
}

const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[8],
  },
  choices: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[8] },
  filter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
    minHeight: minTouchTarget,
    paddingHorizontal: space[16],
    borderWidth: 1,
    borderRadius: radius.sm,
  },
  loading: { minHeight: 240, alignItems: 'center', justifyContent: 'center' },
});
