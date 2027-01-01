import { router } from 'expo-router';
import { View } from 'react-native';

import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { LinkRow } from '@/components/list-row';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { changeDraft, openDraft, startDraft, useSavedDrafts } from '@/lib/draft-store';
import type { ItemDraft } from '@/lib/item-draft';
import { useAllowAi, useMe, useStart } from '@/lib/queries';

/** The List tab. Nobody takes photos before we know that the listing can be published. */
export function StartScreen() {
  const start = useStart();
  return (
    <QueryGate query={useMe()} back={false}>
      {(me) =>
        me === null || me.state === 'new' ? (
          <Screen aboveTabs>
            <EmptyState
              icon="camera"
              title="Your items are welcome here"
              text="Create an account with your school email to list an item."
              action="Create an account"
              onAction={() => router.push('/join/age')}
            />
          </Screen>
        ) : me.state === 'promises' ? (
          <Screen aboveTabs>
            <EmptyState
              icon="user"
              title="One step is left"
              text="Please agree to our community promises. Then you can list an item."
              action="Finish my account"
              onAction={() => router.push('/join/promises')}
            />
          </Screen>
        ) : (
          <QueryGate query={start} back={false}>
            {({ switches }) =>
              switches.ai_drafts && me.ai_allowed === null ? (
                <AiQuestion />
              ) : (
                <Begin withAi={switches.ai_drafts && me.ai_allowed === true} />
              )
            }
          </QueryGate>
        )
      }
    </QueryGate>
  );
}

function takePhotos(wantsAi: boolean) {
  startDraft();
  changeDraft({ wantsAi });
  router.push('/new-item/photos');
}

function fillInMyself() {
  startDraft();
  router.push('/new-item/details');
}

/** Figma 4.01. Nothing is sent before this question is answered. */
function AiQuestion() {
  const allow = useAllowAi();
  const answer = (allowed: boolean) =>
    allow.mutate(allowed, {
      onSuccess: () => (allowed ? takePhotos(true) : fillInMyself()),
    });
  return (
    <Screen
      aboveTabs
      footer={
        <>
          <ProblemBanner problem={allow.error} />
          <Button
            label="Allow and continue"
            loading={allow.isPending}
            onPress={() => answer(true)}
          />
          <Button
            look="secondary"
            label="Fill in the details myself"
            disabled={allow.isPending}
            onPress={() => answer(false)}
          />
        </>
      }
    >
      <Heading
        title="Would you like AI to prepare a draft?"
        text="You take the photos and AI prepares a first draft. You review everything before it is published."
      />
      <InfoRow icon="image" title="We send only your item photos to our AI partner, Anthropic." />
      <InfoRow icon="pin" title="We remove hidden location data first." />
      <InfoRow icon="lock" title="We never send your name, email or messages." />
      <InfoRow icon="edit" title="You choose the condition and the way of exchange. AI does not." />
      <Banner
        tone="info"
        title="You decide"
        text="You can change this in your profile at any time."
      />
      <Drafts />
    </Screen>
  );
}

function Begin({ withAi }: { withAi: boolean }) {
  return (
    <Screen
      aboveTabs
      footer={
        withAi ? (
          <>
            <Button label="Take photos" onPress={() => takePhotos(true)} />
            <Button look="secondary" label="Fill in the details myself" onPress={fillInMyself} />
          </>
        ) : (
          <Button label="Begin" onPress={fillInMyself} />
        )
      }
    >
      <Heading title="List an item" text="It takes about one minute." />
      <InfoRow
        icon="camera"
        title="Two or more photos"
        text="The front and the back. A photo of the label helps too."
      />
      <InfoRow
        icon="edit"
        title="A few details"
        text={
          withAi
            ? 'AI prepares them from your photos, and you check every field.'
            : 'The type, the size, the color and the condition.'
        }
      />
      <InfoRow
        icon="exchange"
        title="Your way of exchange"
        text="You may swap the item or give it away."
      />
      <Drafts />
    </Screen>
  );
}

/** An open draft first, so nobody starts the same item twice. */
function Drafts() {
  const drafts = useSavedDrafts();
  const last = drafts[0];
  if (!last) return null;
  return (
    <View>
      <LinkRow
        icon="edit"
        title="Finish your last draft"
        detail={last.title.trim() || 'No title yet'}
        onPress={() => continueDraft(last)}
      />
      {drafts.length > 1 && (
        <LinkRow
          icon="hanger"
          title="View all drafts"
          detail={`${String(drafts.length)} drafts on this phone`}
          onPress={() => router.push('/my-items?show=drafts')}
        />
      )}
    </View>
  );
}

function continueDraft({ key, wantsAi, photos }: ItemDraft) {
  openDraft(key);
  router.push(wantsAi && photos.length > 0 ? '/new-item/photos' : '/new-item/details');
}
