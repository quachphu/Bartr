import { router } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { IconButton } from '@/components/icon-button';
import { ItemView } from '@/components/item-view';
import { InfoRow } from '@/components/info-row';
import { LinkRow } from '@/components/list-row';
import { MessageRow } from '@/components/message-row';
import { ProblemBanner } from '@/components/problem-banner';
import { PriceDetails } from '@/components/price-details';
import { QueryGate } from '@/components/query-gate';
import { SaveButton } from '@/components/save-button';
import { Screen } from '@/components/screen';
import { ShareRows } from '@/components/share-rows';
import { Sheet } from '@/components/sheet';
import { GiftDetails, LoanDetails, SwapDetails } from '@/components/way-details';
import { codeOf, hideItem, photoUrl, type Item } from '@/lib/backend';
import { enter } from '@/lib/enter';
import { goBack } from '@/lib/go-back';
import { loanPrice } from '@/lib/item-words';
import { showMoney } from '@/lib/money';
import { useChangeItems, useItem, useMe } from '@/lib/queries';

/** Figma 3.22 (member), 10.01 (to borrow), 3.36 (guest) and 3.07 (gone). */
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
  const { swap, gift, owner, price, lend } = item;
  return (
    <ItemView
      item={item}
      headline={lend && price ? loanPrice(price.total_cents, lend.hours) : undefined}
      photos={item.photos.map(({ id }) => photoUrl(id))}
      onBack={goBack}
      actions={!item.is_mine && <OtherButtons item={item} isGuest={isGuest} />}
      aboutPrice={
        price && (
          <PriceDetails
            price={price}
            seller={owner?.preferred_name ?? 'The other student'}
            value={lend?.value_cents}
          />
        )
      }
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
        ) : (
          <AskButton item={item} />
        )
      }
    >
      {lend && <LoanDetails loan={lend} />}
      {lend && !item.is_mine && (
        <InfoRow
          icon="lock"
          title="Nothing is charged before the pickup"
          text="You see the item first. Then you confirm the payment and the card hold."
        />
      )}
      {price && !lend && !item.is_mine && (
        <InfoRow
          icon="lock"
          title="You pay only at the handoff"
          text="Your bank holds the amount. It is charged after you both confirm the code."
        />
      )}
      {swap && <SwapDetails swap={swap} />}
      {gift && <GiftDetails gift={gift} askUntil={gift.ask_until} places={gift.places ?? []} />}
      {owner && !item.is_mine && (
        <LinkRow
          icon="user"
          title={owner.preferred_name}
          detail={`@${owner.username}`}
          onPress={() => router.push(`/students/${owner.username}`)}
        />
      )}
      {owner && !item.is_mine && item.state !== 'exchanged' && (
        <MessageRow item={item.id} other={owner} />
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

/** What a member can do with the item, or the page of what was already started. */
function AskButton({ item }: { item: Item }) {
  const { id, offer_id: offer, exchange_id: exchange, swap, gift, price, lend } = item;
  if (exchange) {
    return (
      <Button label="View your exchange" onPress={() => router.push(`/exchanges/${exchange}`)} />
    );
  }
  if (offer) {
    return (
      <Button
        label={gift || lend ? 'View your request' : 'View your offer'}
        onPress={() => router.push(`/offers/${offer}`)}
      />
    );
  }
  if (lend) {
    return <Button label="Choose dates" onPress={() => router.push(`/offers/borrow?item=${id}`)} />;
  }
  if (price) {
    return (
      <Button
        label={`Buy for ${showMoney(price.total_cents)}`}
        onPress={() => router.push(`/offers/buy?item=${id}`)}
      />
    );
  }
  return swap ? (
    <Button label="Swap for this item" onPress={() => router.push(`/offers/swap?item=${id}`)} />
  ) : (
    <Button label="Request this item" onPress={() => router.push(`/offers/gift?item=${id}`)} />
  );
}

/** The heart, and Figma 3.39 behind the three dots. */
function OtherButtons({ item, isGuest }: { item: Item; isGuest: boolean }) {
  const [open, setOpen] = useState(false);
  const hide = useChangeItems(() => hideItem(item.id));
  return (
    <>
      {!isGuest && <SaveButton item={item} />}
      <IconButton
        on="photo"
        label={`Options for ${item.title}`}
        icon="more"
        onPress={() => setOpen(true)}
      />
      <Sheet visible={open} title="Options for this item" onClose={() => setOpen(false)}>
        <ProblemBanner problem={hide.error} />
        <ShareRows id={item.id} title={item.title} />
        {!isGuest && (
          <LinkRow
            icon="block"
            title="Hide this item"
            detail="You will not see it again"
            onPress={() => hide.mutate(undefined, { onSuccess: goBack })}
          />
        )}
        <LinkRow
          icon="flag"
          title="Report this item"
          onPress={() => {
            setOpen(false);
            router.push(`/report?item=${item.id}`);
          }}
        />
      </Sheet>
    </>
  );
}
