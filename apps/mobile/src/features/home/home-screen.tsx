import { space } from '@bartr/design-tokens';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { LinkRow } from '@/components/list-row';
import { IconButton } from '@/components/icon-button';
import { Logo } from '@/components/logo';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { SearchLink } from '@/components/search-field';
import type { Me, Preferences } from '@/lib/backend';
import { openDraft, useSavedDrafts } from '@/lib/draft-store';
import { placeOf } from '@/lib/item-draft';
import { findPlace } from '@/lib/filters';
import { useMe, useMyItems, useNotices, usePreferences, useSavedItems } from '@/lib/queries';

import { NewItems } from './new-items';

/** Figma 2.01 (member), 2.11 (guest), 2.12 (new campus) and 2.18 (first visit). */
export function HomeScreen() {
  return (
    <QueryGate query={useMe()} back={false}>
      {(me) => <Home me={me} />}
    </QueryGate>
  );
}

function Home({ me }: { me: Me | null }) {
  const isGuest = me === null || me.state === 'new';
  return (
    <Screen
      aboveTabs
      header={
        <View style={styles.header}>
          <Logo />
          {isGuest && (
            <Button small label="Create an account" onPress={() => router.push('/join/age')} />
          )}
          {me?.state === 'active' && <HeaderButtons />}
        </View>
      }
    >
      <SearchLink label="Search clothes" onPress={() => router.navigate('/search')} />
      {me?.state === 'promises' && (
        <Card tinted>
          <AppText kind="titleSm" heading>
            One step is left
          </AppText>
          <AppText color="textSecondary">
            Please agree to our community promises to finish your account.
          </AppText>
          <Button label="Finish my account" onPress={() => router.push('/join/promises')} />
        </Card>
      )}
      {me?.state === 'active' && <OpenDraft />}
      {me?.state === 'active' && <GettingStarted />}
      <NewItems isGuest={me?.state !== 'active'} />
      {me?.state === 'active' && <ForMySizes />}
    </Screen>
  );
}

function HeaderButtons() {
  const hasNews = useNotices().data?.some((notice) => notice.is_new) ?? false;
  return (
    <View style={styles.buttons}>
      <IconButton label="Saved" icon="heart" onPress={() => router.push('/saved')} />
      <IconButton
        label={hasNews ? 'Notifications, new' : 'Notifications'}
        icon="bell"
        dot={hasNews}
        onPress={() => router.push('/notifications')}
      />
    </View>
  );
}

function ForMySizes() {
  const sizes = usePreferences().data?.sizes;
  if (!sizes || Object.keys(sizes).length === 0) return null;
  return (
    <LinkRow
      icon="ruler"
      title="More for your sizes"
      onPress={() => router.push(findPlace({ my_sizes: true }))}
    />
  );
}

function OpenDraft() {
  const [draft] = useSavedDrafts();
  if (!draft) return null;
  return (
    <LinkRow
      icon="edit"
      title="Finish your listing"
      detail={draft.title.trim() || 'Your photos are saved on this phone'}
      onPress={() => {
        openDraft(draft.key);
        router.push(placeOf(draft));
      }}
    />
  );
}

const hasAnswers = ({ sizes, styles: liked, places, free_times }: Preferences) =>
  Object.keys(sizes).length + liked.length + places.length + free_times.length > 0;

/** Only steps that a student can do today. The card leaves when all are done. */
function GettingStarted() {
  const preferences = usePreferences().data;
  const items = useMyItems().data;
  const saved = useSavedItems().data;
  if (!preferences || !items || !saved) return null;
  const steps = [
    { title: 'Tour completed', done: true },
    { title: 'School email verified', done: true },
    {
      title: 'Set your preferences',
      done: hasAnswers(preferences),
      icon: 'ruler',
      open: () => router.push('/preferences'),
    },
    {
      title: 'Add your first item',
      done: items.length > 0,
      icon: 'camera',
      open: () => router.push('/list'),
    },
    {
      title: 'Save three items you like',
      done: saved.length >= 3,
      icon: 'heart',
      open: () => router.navigate('/search'),
    },
  ] as const;
  const done = steps.filter((step) => step.done).length;
  if (done === steps.length) return null;
  return (
    <Card tinted>
      <View style={styles.between}>
        <AppText kind="titleSm" heading>
          Getting started
        </AppText>
        <AppText kind="bodySmStrong" color="textSecondary">
          {`${String(done)} of ${String(steps.length)}`}
        </AppText>
      </View>
      {steps.map((step) =>
        step.done ? (
          <View
            key={step.title}
            accessible
            accessibilityLabel={`${step.title}, done`}
            style={styles.step}
          >
            <Icon name="checkCircle" color="statusSuccessText" />
            <AppText color="textSecondary">{step.title}</AppText>
          </View>
        ) : (
          <Pressable
            key={step.title}
            accessibilityRole="button"
            accessibilityLabel={step.title}
            onPress={step.open}
            style={styles.step}
          >
            <Icon name={step.icon} />
            <AppText kind="bodyStrong" style={styles.fill}>
              {step.title}
            </AppText>
            <Icon name="chevronRight" size={20} />
          </Pressable>
        ),
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[8],
    minHeight: 56,
    paddingVertical: space[4],
    paddingHorizontal: space[20],
  },
  buttons: { flexDirection: 'row' },
  between: { flexDirection: 'row', justifyContent: 'space-between', gap: space[8] },
  step: { flexDirection: 'row', alignItems: 'center', gap: space[12], minHeight: 48 },
  fill: { flex: 1 },
});
