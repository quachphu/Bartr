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
import { IconButton } from '@/components/icon-button';
import { LendDays } from '@/components/lend-days';
import { LinkRow } from '@/components/list-row';
import { Photo } from '@/components/photo';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { ShareSheet } from '@/components/share-sheet';
import { Sheet } from '@/components/sheet';
import {
  codeOf,
  pauseItem,
  photoUrl,
  removeItem,
  saveDays,
  type Item,
  type LendChoices,
  type RemoveReason,
} from '@/lib/backend';
import { startChange } from '@/lib/draft-store';
import { goBack } from '@/lib/go-back';
import { dayWords, priceWords } from '@/lib/item-words';
import { showMoney } from '@/lib/money';
import { useChangeItems, useItem, useLendChoices } from '@/lib/queries';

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
  return (
    <MyItemGate id={id}>
      {(item) =>
        item.state === 'held' ? (
          <Held item={item} />
        ) : item.exchange_id && item.lend ? (
          <InLoan item={item} />
        ) : item.exchange_id ? (
          <Reserved item={item} />
        ) : (
          <MyListing item={item} />
        )
      }
    </MyItemGate>
  );
}

/** Nobody else sees it, and nothing can change until a person of our team has looked at it. */
function Held({ item }: { item: Item }) {
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={<Button label="Contact our team" onPress={() => router.push('/help/contact')} />}
    >
      <Banner
        tone="warning"
        title="We are reviewing this listing"
        text="It is hidden until a member of our team has looked at it. Nothing has been decided."
      />
      {item.photos[0] && <Photo source={{ uri: photoUrl(item.photos[0].id) }} width={96} />}
      <AppText kind="titleMd" heading>
        {item.title}
      </AppText>
      <LinkRow
        icon="user"
        title="Community Guidelines"
        detail="What can be listed on BARTR"
        onPress={() => router.push('/policies/guidelines')}
      />
    </Screen>
  );
}

/** Figma 14.31: promised to one student, so nothing of the listing can change. */
function Reserved({ item }: { item: Item }) {
  const { exchange_id: exchange, photos } = item;
  const isOver = item.state === 'exchanged';
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <Button
          label="View your exchange"
          onPress={() => router.push(`/exchanges/${exchange ?? ''}`)}
        />
      }
    >
      <Banner
        tone={isOver ? 'success' : 'warning'}
        title={isOver ? 'This item has a new owner' : 'This item is reserved for one student'}
        text={
          isOver
            ? 'The listing is no longer visible.'
            : 'You accepted an offer, so the photos and the description are locked. This protects both of you.'
        }
      />
      {photos[0] && <Photo source={{ uri: photoUrl(photos[0].id) }} width={96} />}
      <AppText kind="titleMd" heading>
        {item.title}
      </AppText>
      {!isOver && (
        <View>
          <AppText kind="label">What you can still do</AppText>
          <LinkRow
            icon="calendar"
            title="Change place or time"
            onPress={() => router.push(`/exchanges/change?id=${exchange ?? ''}`)}
          />
          <LinkRow
            danger
            icon="close"
            title="Cancel this exchange"
            onPress={() => router.push(`/exchanges/cancel?id=${exchange ?? ''}`)}
          />
        </View>
      )}
    </Screen>
  );
}

/** Promised for some days. Other days stay open, and the lender can still block them. */
function InLoan({ item }: { item: Item }) {
  const { id, exchange_id: exchange, photos } = item;
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <Button
          label="View your exchange"
          onPress={() => router.push(`/exchanges/${exchange ?? ''}`)}
        />
      }
    >
      <Banner
        tone="info"
        title="This item is in a loan"
        text="The photos and the rules are locked until it is complete. Students can ask for other days."
      />
      {photos[0] && <Photo source={{ uri: photoUrl(photos[0].id) }} width={96} />}
      <AppText kind="titleMd" heading>
        {item.title}
      </AppText>
      {item.offers > 0 && <AskedRow item={item} />}
      <DaysRow id={id} />
    </Screen>
  );
}
const DaysRow = ({ id }: { id: string }) => (
  <LinkRow
    icon="calendar"
    title="Days when it is available"
    onPress={() => router.push(`/my-items/days?id=${id}`)}
  />
);
const AskedRow = ({ item }: { item: Item }) => (
  <LinkRow
    icon="exchange"
    title={
      item.offers === 1 ? '1 student asked for it' : `${String(item.offers)} students asked for it`
    }
    detail="Please give them an answer"
    onPress={() => router.push(item.gift ? `/my-items/offers?item=${item.id}` : '/exchanges')}
  />
);

/** Figma 11.01 and 11.17. */
export function ItemDaysScreen({ id }: { id: string }) {
  const choices = useLendChoices();
  return (
    <MyItemGate id={id}>
      {(item) => (
        <QueryGate query={choices} title="Available days">
          {(limits) => <ItemDays item={item} limits={limits} />}
        </QueryGate>
      )}
    </MyItemGate>
  );
}

function ItemDays({ item, limits }: { item: Item; limits: LendChoices }) {
  const { first_day: first, last_day: last } = limits;
  const [days, setDays] = useState([...(item.lend?.blocked_days ?? [])]);
  const [hours, setHours] = useState(item.lend?.hours ?? 72);
  const save = useChangeItems(() => {
    return saveDays(
      item.id,
      days.filter((day) => day >= first),
      hours,
    );
  });
  return (
    <Screen
      title="Available days"
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={save.error} />
          <Button
            label="Save"
            loading={save.isPending}
            onPress={() => save.mutate(undefined, { onSuccess: goBack })}
          />
        </>
      }
    >
      <LendDays {...{ first, last, days, hours }} onDays={setDays} onHours={setHours} />
    </Screen>
  );
}

function MyListing({ item }: { item: Item }) {
  const { id, photos } = item;
  const [asks, setAsks] = useState(false);
  const [shares, setShares] = useState(false);
  const pause = useChangeItems((paused: boolean) => pauseItem(id, paused));
  const isPaused = item.state === 'paused';
  const change = (
    place: '/new-item/details' | '/new-item/way' | '/new-item/sell' | '/new-item/lend',
  ) => {
    startChange(item);
    router.push(place);
  };
  return (
    <Screen
      title={title}
      onBack={goBack}
      // A link to something that nobody can see would be a dead end.
      actions={
        item.state === 'active' && (
          <IconButton label="Share your listing" icon="share" onPress={() => setShares(true)} />
        )
      }
    >
      <ShareSheet item={item} visible={shares} onClose={() => setShares(false)} />
      <View style={styles.top}>
        {photos[0] && <Photo source={{ uri: photoUrl(photos[0].id) }} width={96} />}
        <View style={styles.words}>
          <AppText kind="titleMd" heading>
            {item.title}
          </AppText>
          {item.price ? (
            <>
              <AppText>{`${item.lend ? 'The borrower' : 'Buyer'} pays ${showMoney(item.price.total_cents)}`}</AppText>
              <AppText>{`You receive ${showMoney(item.price.item_cents)}`}</AppText>
            </>
          ) : (
            <AppText>{priceWords(item)}</AppText>
          )}
          <AppText kind="bodySm" color="textSecondary">
            {`Published on ${dayWords(item.published_at)}`}
          </AppText>
        </View>
      </View>
      <ProblemBanner problem={pause.error} />
      {item.offers > 0 && <AskedRow item={item} />}
      {item.state === 'waiting' && (
        <>
          <Banner
            tone="warning"
            title="Your listing waits for your earnings setup"
            text="Stripe needs something from you. Other students see the listing again after that."
          />
          <Button label="Open the earnings setup" onPress={() => router.push('/earnings')} />
        </>
      )}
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
        {item.lend && (
          <>
            <LinkRow
              icon="borrow"
              title="Change the price and the rules"
              onPress={() => change('/new-item/lend')}
            />
            <DaysRow id={id} />
          </>
        )}
        {item.price && !item.lend && (
          <LinkRow icon="tag" title="Change the price" onPress={() => change('/new-item/sell')} />
        )}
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
        {item.state === 'active' && (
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
