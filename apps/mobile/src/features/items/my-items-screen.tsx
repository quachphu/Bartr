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

const tabs = ['On campus', 'Drafts'] as const;
type Tab = (typeof tabs)[number];

/** Figma 14.09 and 14.10. "Finished" joins when exchanges are built. */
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
          ) : mine.length > 0 ? (
            <View>
              {mine.map((item) => (
                <PublishedRow key={item.id} item={item} />
              ))}
            </View>
          ) : (
            <EmptyState
              icon="hanger"
              title="You have not listed an item yet"
              text="Your published items appear here."
            />
          )}
        </Screen>
      )}
    </QueryGate>
  );
}

function PublishedRow({ item }: { item: MyItem }) {
  const [now] = useState(() => Date.now());
  const isOver = item.ask_until !== null && Date.parse(item.ask_until) < now;
  const status =
    item.state === 'paused'
      ? 'Paused'
      : isOver
        ? 'The time for requests is over'
        : item.ask_until
          ? `Open until ${dayWords(item.ask_until)}`
          : 'Visible on campus';
  return (
    <Row
      photo={photoUrl(item.photo)}
      title={item.title}
      detail={`${sizeWords(item)}. ${wayWords(item.ways)}.`}
      status={status}
      onPress={() => router.push(`/my-items/${item.id}`)}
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
