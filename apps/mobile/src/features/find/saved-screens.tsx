import { space } from '@bartr/design-tokens';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { ItemGrid } from '@/components/item-grid';
import { LinkRow, SwitchRow } from '@/components/list-row';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { changeSearch, type SavedItem, type SavedSearch } from '@/lib/backend';
import { enter } from '@/lib/enter';
import { findPlace, searchName } from '@/lib/filters';
import { goBack } from '@/lib/go-back';
import { searchesKey, useSavedItems, useSearches } from '@/lib/queries';

/** Figma 2.07 and 2.16. */
export function SavedScreen() {
  return (
    <QueryGate query={useSavedItems()} title="Saved">
      {(items) => <Saved items={items} />}
    </QueryGate>
  );
}

function Saved({ items }: { items: readonly SavedItem[] }) {
  return (
    <Screen title="Saved" onBack={goBack}>
      <LinkRow
        icon="search"
        title="Saved searches"
        onPress={() => router.push('/saved/searches')}
      />
      {items.length > 0 ? (
        <ItemGrid items={items} />
      ) : (
        <EmptyState
          icon="heart"
          title="Save the items you like"
          text="Select the heart on an item, and you will find it here."
          action="Browse items"
          onAction={() => enter('/home')}
        />
      )}
    </Screen>
  );
}

/** Figma 2.09. */
export function SearchesScreen() {
  return (
    <QueryGate query={useSearches()} title="Saved searches">
      {(searches) => <Searches searches={searches} />}
    </QueryGate>
  );
}

const newWords = (count: number) =>
  count === 0
    ? 'No new items'
    : count === 1
      ? '1 new item'
      : `${count === 10 ? '10 or more' : String(count)} new items`;

function Searches({ searches }: { searches: readonly SavedSearch[] }) {
  const client = useQueryClient();
  const change = useMutation({
    networkMode: 'always',
    mutationFn: ({ id, what }: { id: string; what: Parameters<typeof changeSearch>[1] }) =>
      changeSearch(id, what),
    onSuccess: (next) => client.setQueryData(searchesKey, next),
  });
  return (
    <Screen
      title="Saved searches"
      onBack={goBack}
      footer={
        searches.length > 0 && (
          <Button
            look="secondary"
            label="Start a new search"
            onPress={() => router.dismissTo('/search')}
          />
        )
      }
    >
      <ProblemBanner problem={change.error} />
      {searches.length === 0 ? (
        <EmptyState
          icon="search"
          title="No saved searches yet"
          text="Save a search, and we will inform you when a matching item is added."
          action="Start a new search"
          onAction={() => router.dismissTo('/search')}
        />
      ) : (
        <AppText kind="bodySm" color="textSecondary">
          New items appear in your notifications in the app.
        </AppText>
      )}
      {searches.map(({ id, filters, informs, new_items }) => (
        <Card key={id}>
          <LinkRow
            icon="search"
            title={searchName(filters)}
            detail={newWords(new_items)}
            onPress={() => {
              change.mutate({ id, what: 'seen' });
              router.push(findPlace(filters));
            }}
          />
          <SwitchRow
            icon="bell"
            title="Inform me about new items"
            on={informs}
            onChange={(on) => change.mutate({ id, what: on ? 'inform' : 'silent' })}
          />
          <View style={styles.remove}>
            <Button
              small
              look="quiet"
              label={`Remove “${searchName(filters)}”`}
              onPress={() => change.mutate({ id, what: 'removed' })}
            />
          </View>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({ remove: { paddingLeft: space[16] } });
