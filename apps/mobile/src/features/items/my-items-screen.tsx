import { radius, space } from '@bartr/design-tokens';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ChipGroup } from '@/components/chip-group';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icon';
import { Photo } from '@/components/photo';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { photoUrl, type MyItem } from '@/lib/backend';
import { deleteDraft, openDraft, photoSource, useSavedDrafts } from '@/lib/draft-store';
import { goBack } from '@/lib/go-back';
import { missingDetails, placeOf, type ItemDraft } from '@/lib/item-draft';
import { dayWords, listWords, sizeWords, wayWords } from '@/lib/item-words';
import { useMyItems } from '@/lib/queries';
import { useTheme } from '@/theme/use-theme';

const tabs = ['On campus', 'Drafts', 'Finished'] as const;
type Tab = (typeof tabs)[number];

/** Figma 14.09, 14.10 and 14.11. */
export function MyItemsScreen({ show }: { show: 'items' | 'drafts' }) {
  const [tab, setTab] = useState<Tab>(show === 'drafts' ? 'Drafts' : 'On campus');
  const list = () => router.push('/list');
  const items = useMyItems();
  return (
    <QueryGate query={items} title="My items">
      {(mine) => (
        <Screen
          title="My items"
          onBack={goBack}
          footer={<Button label="List an item" onPress={list} />}
        >
          <ChipGroup
            single
            label="Show"
            options={tabs}
            selected={[tab]}
            onChange={([answer]) => setTab(answer as Tab)}
          />
          {tab === 'Drafts' ? (
            <Drafts />
          ) : (
            <Published
              items={mine.filter(({ state }) => (state === 'exchanged') === (tab === 'Finished'))}
              isFinished={tab === 'Finished'}
            />
          )}
        </Screen>
      )}
    </QueryGate>
  );
}

type PublishedProps = { items: readonly MyItem[]; isFinished: boolean };
function Published({ items, isFinished }: PublishedProps) {
  if (items.length === 0) {
    return isFinished ? (
      <EmptyState
        icon="checkCircle"
        title="No finished items yet"
        text="Items with a new owner appear here."
      />
    ) : (
      <EmptyState
        icon="hanger"
        title="You have not listed an item yet"
        text="Your published items appear here."
      />
    );
  }
  return (
    <View>
      {items.map((item) => (
        <PublishedRow key={item.id} item={item} />
      ))}
    </View>
  );
}

function statusOf(item: MyItem, now: number): string {
  if (item.state === 'exchanged') {
    // A borrower who paid the full value of a lost item may keep it.
    if (item.ways.includes('borrow')) return 'Not available any more';
    const way = item.price ? 'Sold' : item.ways.includes('gift') ? 'Given away' : 'Swapped';
    return item.exchanged_at ? `${way} on ${dayWords(item.exchanged_at)}` : way;
  }
  if (item.state === 'held') return 'Our team is reviewing it';
  if (item.state === 'waiting') return 'Waits for your earnings setup';
  if (item.state === 'reserved') return 'Reserved for one student';
  if (item.exchange_id && item.ways.includes('borrow')) return 'In a loan';
  if (item.offers > 0)
    return item.offers === 1 ? '1 student asked' : `${String(item.offers)} students asked`;
  if (item.state === 'paused') return 'Paused';
  if (!item.ask_until) return 'Visible on campus';
  return Date.parse(item.ask_until) < now
    ? 'The time for requests is over'
    : `Open until ${dayWords(item.ask_until)}`;
}

function PublishedRow({ item }: { item: MyItem }) {
  const [now] = useState(() => Date.now());
  return (
    <Row
      photo={photoUrl(item.photo)}
      title={item.title}
      detail={`${sizeWords(item)}. ${wayWords(item.ways)}.`}
      status={statusOf(item, now)}
      onPress={() =>
        router.push(
          // An item to lend stays on campus, so its page is still useful.
          item.exchange_id && !item.ways.includes('borrow')
            ? `/exchanges/${item.exchange_id}`
            : `/my-items/${item.id}`,
        )
      }
    />
  );
}

function Drafts() {
  const drafts = useSavedDrafts();
  const [asks, setAsks] = useState<ItemDraft>();
  if (drafts.length === 0) {
    return (
      <EmptyState
        icon="edit"
        title="You have no drafts"
        text="A listing that you do not finish is saved here."
      />
    );
  }
  return (
    <View style={styles.drafts}>
      {drafts.map((draft) => {
        const missing = missingDetails(draft);
        const title = draft.title.trim() || 'No title yet';
        return (
          <View key={draft.key}>
            <Row
              photo={draft.photos[0] && photoSource(draft.photos[0])}
              title={title}
              detail={
                missing.length > 0
                  ? `Still needs ${listWords(missing)}.`
                  : 'Ready for the next step.'
              }
              status="Not finished"
              onPress={() => {
                openDraft(draft.key);
                router.push(placeOf(draft));
              }}
            />
            <Button
              small
              look="quiet"
              label={`Delete the draft “${title}”`}
              onPress={() => setAsks(draft)}
            />
          </View>
        );
      })}
      <AppText kind="bodySm" color="textSecondary">
        Drafts stay on this phone until you publish or delete them, or log out.
      </AppText>
      <ConfirmDialog
        visible={asks !== undefined}
        title="Delete this draft?"
        text="Its photos and details are removed from this phone. This cannot be undone."
        confirm="Delete the draft"
        cancel="Keep the draft"
        onConfirm={() => {
          if (asks) deleteDraft(asks.key);
          setAsks(undefined);
        }}
        onCancel={() => setAsks(undefined)}
      />
    </View>
  );
}

type RowProps = {
  photo?: string;
  title: string;
  detail: ReactNode & string;
  status: string;
  onPress: () => void;
};
function Row({ photo, title, detail, status, onPress }: RowProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${status}`}
      accessibilityHint={detail}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { borderColor: theme.borderSubtle },
        pressed && { backgroundColor: theme.bgSecondary },
      ]}
    >
      {photo ? (
        <Photo source={{ uri: photo }} width={72} />
      ) : (
        <View style={[styles.empty, { backgroundColor: theme.bgTertiary }]}>
          <Icon name="image" />
        </View>
      )}
      <View style={styles.words}>
        <AppText kind="bodyStrong">{title}</AppText>
        <AppText kind="bodySm" color="textSecondary">
          {detail}
        </AppText>
        <AppText kind="bodySmStrong">{status}</AppText>
      </View>
      <Icon name="chevronRight" size={20} color="textSecondary" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  drafts: { gap: space[16] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[16],
    paddingVertical: space[12],
    borderBottomWidth: 1,
  },
  words: { flex: 1, gap: space[2] },
  empty: {
    width: 72,
    height: 90,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
