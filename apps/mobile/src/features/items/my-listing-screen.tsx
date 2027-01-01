import { space } from '@bartr/design-tokens';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { ChipGroup } from '@/components/chip-group';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { EmptyState } from '@/components/empty-state';
import { Heading } from '@/components/heading';
import { LinkRow } from '@/components/list-row';
import { Photo } from '@/components/photo';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import {
  codeOf,
  pauseItem,
  photoUrl,
  removeItem,
  type Item,
  type RemoveReason,
} from '@/lib/backend';
import { startChange } from '@/lib/draft-store';
import { goBack } from '@/lib/go-back';
import { dayWords, priceWords } from '@/lib/item-words';
import { useChangeItems, useItem } from '@/lib/queries';

const title = 'My listing';

/** Loads one item of this student. Another student's item, or a removed one, has nothing to change. */
function MyItemGate({ id, children }: { id: string; children: (item: Item) => React.ReactNode }) {
  const item = useItem(id);
  const isGone = item.error ? codeOf(item.error) === 'not_found' : item.data?.is_mine === false;
  if (isGone) {
    return (
      <Screen title={title} onBack={goBack}>
        <EmptyState
          icon="hanger"
          title="This listing does not exist any more"
          text="Your other items are in My items."
          action="Open My items"
          onAction={() => router.dismissTo('/my-items')}
        />
      </Screen>
    );
  }
  return (
    <QueryGate query={item} title={title}>
      {children}
    </QueryGate>
  );
}

/** Figma 14.12, 14.14 and 14.32. */
export function MyListingScreen({ id }: { id: string }) {
  return <MyItemGate id={id}>{(item) => <MyListing item={item} />}</MyItemGate>;
}

function MyListing({ item }: { item: Item }) {
  const { id, photos } = item;
  const [asks, setAsks] = useState(false);
  const pause = useChangeItems((paused: boolean) => pauseItem(id, paused));
  const isPaused = item.state === 'paused';
  const change = (place: '/new-item/details' | '/new-item/way') => {
    startChange(item);
    router.push(place);
  };
  return (
    <Screen title={title} onBack={goBack}>
      <View style={styles.top}>
        {photos[0] && <Photo source={{ uri: photoUrl(photos[0].id) }} width={96} />}
        <View style={styles.words}>
          <AppText kind="titleMd" heading>
            {item.title}
          </AppText>
          <AppText>{priceWords(item.ways)}</AppText>
          <AppText kind="bodySm" color="textSecondary">
            {`Published on ${dayWords(item.published_at)}`}
          </AppText>
        </View>
      </View>
      <ProblemBanner problem={pause.error} />
      {isPaused && (
        <>
          <Banner
            tone="warning"
            title="Your listing is paused"
            text="Other students cannot see it. You can continue at any time."
          />
          <Button
            label="Make it visible again"
            loading={pause.isPending}
            onPress={() => pause.mutate(false)}
          />
        </>
      )}
      <View>
        <LinkRow
          icon="edit"
          title="Edit details or photos"
          onPress={() => change('/new-item/details')}
        />
        <LinkRow
          icon="exchange"
          title="Change how it can be exchanged"
          onPress={() => change('/new-item/way')}
        />
        <LinkRow
          icon="search"
          title="Preview as others see it"
          onPress={() => router.push(`/items/${id}`)}
        />
        {!isPaused && (
          <LinkRow
            icon="clock"
            title="Pause this listing"
            detail="Hide it for a while"
            onPress={() => setAsks(true)}
          />
        )}
        <LinkRow
          danger
          icon="trash"
          title="Remove this listing"
          onPress={() => router.push(`/my-items/remove?id=${id}`)}
        />
      </View>
      <Sheet
        visible={asks}
        title="Pause this listing?"
        text="Other students will not see it. You can continue at any time."
        onClose={() => setAsks(false)}
      >
        <Button
          label="Pause this listing"
          loading={pause.isPending}
          onPress={() => pause.mutate(true, { onSettled: () => setAsks(false) })}
        />
        <Button look="secondary" label="Keep it visible" onPress={() => setAsks(false)} />
      </Sheet>
    </Screen>
  );
}

const reasons: Record<string, RemoveReason> = {
  'I would like to keep it': 'keep',
  'It found a new owner outside BARTR': 'outside',
  'I listed it by mistake': 'mistake',
  'I did not receive suitable offers': 'no_offers',
};

/** Figma 14.33 and 14.15. */
export function RemoveListingScreen({ id }: { id: string }) {
  return <MyItemGate id={id}>{(item) => <RemoveListing item={item} />}</MyItemGate>;
}

function RemoveListing({ item }: { item: Item }) {
  const [reason, setReason] = useState('');
  const [asks, setAsks] = useState(false);
  const remove = useChangeItems((why: RemoveReason) => removeItem(item.id, why));
  const pause = useChangeItems(() => pauseItem(item.id, true));
  const why = reasons[reason];
  return (
    <Screen
      title="Remove listing"
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={remove.error ?? pause.error} />
          <Button
            look="danger"
            label="Remove this listing"
            disabled={why === undefined || pause.isPending}
            onPress={() => setAsks(true)}
          />
          {item.state === 'active' && (
            <Button
              look="secondary"
              label="Pause it instead"
              loading={pause.isPending}
              onPress={() => pause.mutate(undefined, { onSuccess: goBack })}
            />
          )}
        </>
      }
    >
      <Heading
        title="Why would you like to remove it?"
        text="This helps us to improve. Your answer is private."
      />
      <ChipGroup
        single
        label="Your reason"
        options={Object.keys(reasons)}
        selected={[reason]}
        onChange={([answer = '']) => setReason(answer)}
      />
      <ConfirmDialog
        visible={asks}
        title="Remove this listing?"
        text="Other students will not see it any more. This cannot be undone."
        confirm="Remove"
        cancel="Keep my listing"
        loading={remove.isPending}
        onConfirm={() => {
          if (!why) return;
          remove.mutate(why, {
            onSuccess: () => router.dismissTo('/my-items'),
            onError: () => setAsks(false),
          });
        }}
        onCancel={() => setAsks(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', gap: space[16] },
  words: { flex: 1, gap: space[4] },
});
