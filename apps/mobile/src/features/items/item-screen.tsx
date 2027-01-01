import { router } from 'expo-router';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { ItemView } from '@/components/item-view';
import { FactRow } from '@/components/list-row';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { GiftDetails, SwapDetails } from '@/components/way-details';
import { codeOf, photoUrl, type Item } from '@/lib/backend';
import { enter } from '@/lib/enter';
import { goBack } from '@/lib/go-back';
import { useItem, useMe } from '@/lib/queries';

/** Figma 3.22 (member), 3.36 (guest) and 3.07 (gone). */
export function ItemScreen({ id }: { id: string }) {
  const item = useItem(id);
  const me = useMe().data;
  if (item.error && codeOf(item.error) === 'not_found') {
    return (
      <Screen onBack={goBack}>
        <EmptyState
          icon="hanger"
          title="This item is not available any more"
          text="It may have a new owner, or the student removed it."
          action="View other items"
          onAction={() => enter('/home')}
        />
      </Screen>
    );
  }
  return (
    <QueryGate query={item}>
      {(data) => <ItemPage item={data} isGuest={me === null || me?.state === 'new'} />}
    </QueryGate>
  );
}

function ItemPage({ item, isGuest }: { item: Item; isGuest: boolean }) {
  const { swap, gift, owner } = item;
  return (
    <ItemView
      item={item}
      photos={item.photos.map(({ id }) => photoUrl(id))}
      onBack={goBack}
      note={
        item.state === 'paused' && (
          <Banner
            tone="warning"
            title="Your listing is paused"
            text="Other students cannot see it."
          />
        )
      }
      footer={
        item.is_mine ? (
          <Button label="Change my listing" onPress={() => router.push(`/my-items/${item.id}`)} />
        ) : isGuest ? (
          <>
            <Button label="Create an account" onPress={() => router.push('/join/age')} />
            <Button look="secondary" label="Continue browsing" onPress={goBack} />
          </>
        ) : undefined
      }
    >
      {swap && <SwapDetails swap={swap} />}
      {gift && <GiftDetails gift={gift} askUntil={gift.ask_until} places={gift.places ?? []} />}
      {owner && !item.is_mine && (
        <FactRow icon="user" title={owner.preferred_name} detail={`@${owner.username}`} />
      )}
      {isGuest && (
        <>
          <AppText kind="bodyStrong">Create an account to see who shares this</AppText>
          <AppText kind="bodySm" color="textSecondary">
            Names and meetup places are visible to verified students only.
          </AppText>
        </>
      )}
    </ItemView>
  );
}
