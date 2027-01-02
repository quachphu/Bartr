import { router } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { CheckboxRow } from '@/components/checkbox-row';
import { EmptyState } from '@/components/empty-state';
import { ItemView } from '@/components/item-view';
import { ProblemBanner } from '@/components/problem-banner';
import { Screen } from '@/components/screen';
import { GiftDetails, LoanDetails, SwapDetails } from '@/components/way-details';
import { codeOf } from '@/lib/backend';
import { changeDraft, photoSource, useDraft } from '@/lib/draft-store';
import { enter } from '@/lib/enter';
import { goBack } from '@/lib/go-back';
import { itemOf, missingDetails, missingWay } from '@/lib/item-draft';
import { loanPrice } from '@/lib/item-words';
import { feeOf } from '@/lib/money';
import { useCampusPlaces, useEarnings, usePublish, useStart } from '@/lib/queries';

const dayMs = 86_400_000;

/** Figma 4.34, 4.35, 4.36 and 4.16. The same component shows the published item. */
export function PreviewScreen() {
  const draft = useDraft();
  const { way } = draft;
  const prices = useStart().data?.prices;
  // Who sells or lends receives money, so Stripe must know this student.
  const earns = way === 'sell' || way === 'borrow';
  const needsSetup = useEarnings(earns).data?.state !== 'ready' && earns;
  const spots = useCampusPlaces().data ?? [];
  const publish = usePublish();
  const [missing, setMissing] = useState(false);
  const [now] = useState(() => Date.now());

  // A link opens this page without a draft.
  if (way === undefined || missingDetails(draft).length + missingWay(draft).length > 0) {
    if (publish.isSuccess) return null;
    return (
      <Screen title="New listing" onBack={goBack}>
        <EmptyState
          icon="edit"
          title="Your listing is not complete yet"
          text="Please finish the details first."
          action="Open the details"
          onAction={() => router.replace('/new-item/details')}
        />
      </Screen>
    );
  }

  const item = itemOf(draft);
  const { lend } = item;
  const cents = lend?.cents ?? item.sell?.cents;
  const rule = lend ? prices?.loan : prices?.purchase;
  const fee = rule && cents !== undefined ? feeOf(cents, rule) : 0;
  const price =
    cents === undefined ? null : { item_cents: cents, fee_cents: fee, total_cents: cents + fee };
  const send = () => {
    if (!draft.promise) return setMissing(true);
    return publish.mutate(undefined, {
      onSuccess: (id) => enter(`/new-item/published?way=${way}&id=${id}`),
    });
  };

  if (publish.error && codeOf(publish.error) === 'offline') {
    return (
      <Screen
        title="New listing"
        onBack={() => publish.reset()}
        footer={
          <>
            <Button label="Try again" onPress={send} />
            <Button look="secondary" label="Keep as a draft" onPress={() => enter('/home')} />
          </>
        }
      >
        <EmptyState
          icon="offline"
          title="Your listing is not published yet"
          text="The connection was interrupted. Everything is saved on your phone."
        />
      </Screen>
    );
  }

  return (
    <ItemView
      item={{ ...item, ways: [way], price }}
      headline={lend && price ? loanPrice(price.total_cents, lend.hours) : undefined}
      photos={draft.photos.map(photoSource)}
      onBack={goBack}
      note={
        <Banner
          tone="info"
          title="Preview"
          text="Other students will see your listing like this."
        />
      }
      footer={
        <>
          <ProblemBanner problem={publish.error} />
          {needsSetup ? (
            <>
              <AppText kind="bodySm" color="textSecondary">
                Before you publish, Stripe needs a few details once. Your listing is saved.
              </AppText>
              <Button label="Set up your earnings" onPress={() => router.push('/earnings')} />
            </>
          ) : (
            <>
              {/* Beside the button, so nobody has to search for what is missing. */}
              <CheckboxRow
                label="I confirm that this item belongs to me and is genuine"
                checked={draft.promise}
                missing={missing && !draft.promise}
                onChange={(promise) => changeDraft({ promise })}
              />
              {missing && !draft.promise && (
                <AppText accessibilityRole="alert" kind="bodySm" color="statusErrorText">
                  Please confirm this before you publish.
                </AppText>
              )}
              <Button label="Publish" loading={publish.isPending} onPress={send} />
            </>
          )}
          <Button
            look="secondary"
            label="Edit the details"
            disabled={publish.isPending}
            onPress={() => router.dismissTo('/new-item/details')}
          />
        </>
      }
    >
      {lend && <LoanDetails loan={lend} />}
      {way === 'swap' && <SwapDetails swap={draft.swap} />}
      {way === 'gift' && (
        <GiftDetails
          gift={draft.gift}
          askUntil={new Date(now + draft.gift.days * dayMs).toISOString()}
          places={spots.filter(({ id }) => draft.gift.places.includes(id)).map(({ name }) => name)}
        />
      )}
    </ItemView>
  );
}
