import { radius, space } from '@bartr/design-tokens';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { EmptyState } from '@/components/empty-state';
import { LinkRow } from '@/components/list-row';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { TeamRow } from '@/components/team-row';
import type { Member, Preferences } from '@/lib/backend';
import { enter } from '@/lib/enter';
import { deleteAllDrafts, useSavedDrafts } from '@/lib/draft-store';
import { useMe, usePreferences, useStart } from '@/lib/queries';
import { forgetSearches } from '@/lib/recent-searches';
import { logOut } from '@/lib/sign-in';
import { useTheme } from '@/theme/use-theme';

type Answers = (preferences: Preferences) => ReactNode;

/**
 * The first part of Figma 14.01 and 16.01. Reviews, payments and the other settings appear here
 * when they are built.
 */
export function ProfileScreen({ answers }: { answers: Answers }) {
  return (
    <QueryGate query={useMe()} back={false}>
      {(me) =>
        me === null || me.state === 'new' ? (
          <GuestProfile />
        ) : (
          <MemberProfile me={me} answers={answers} />
        )
      }
    </QueryGate>
  );
}

function GuestProfile() {
  return (
    <Screen aboveTabs>
      <EmptyState
        icon="user"
        title="Your profile starts here"
        text="Create an account with your school email, or log in."
        action="Create an account"
        onAction={() => router.push('/join/age')}
      />
      <View style={styles.centered}>
        <Button
          look="quiet"
          label="I already have an account"
          onPress={() => router.push('/login')}
        />
      </View>
      <HelpRows />
    </Screen>
  );
}

function MemberProfile({ me, answers }: { me: Member; answers: Answers }) {
  const theme = useTheme();
  const client = useQueryClient();
  const hasDrafts = useSavedDrafts().length > 0;
  const canUseAi = useStart().data?.switches.ai_drafts === true;
  const [asks, setAsks] = useState(false);
  const leave = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      await logOut();
      // The next person on this phone must not see anything of this student.
      client.clear();
      deleteAllDrafts();
      forgetSearches();
      setAsks(false);
      enter('/welcome');
    },
  });

  return (
    <Screen aboveTabs>
      <View style={styles.person}>
        <View style={[styles.avatar, { backgroundColor: theme.bgTertiary }]}>
          <AppText aria-hidden kind="titleLg" maxFontSizeMultiplier={1.3}>
            {me.preferred_name.slice(0, 1).toUpperCase()}
          </AppText>
        </View>
        <AppText kind="titleLg" heading>
          {me.preferred_name}
        </AppText>
        <AppText kind="bodySm" color="textSecondary">
          {`@${me.username}, ${me.campus}`}
        </AppText>
      </View>
      {me.state === 'active' && me.paused_why && (
        <>
          <Banner
            tone="warning"
            title="Your account is paused"
            text="You can finish what is open, but not start something new."
          />
          <Button
            look="secondary"
            label="Read why"
            onPress={() => router.push('/settings/paused')}
          />
        </>
      )}
      {me.state === 'active' ? (
        <>
          <Group title="My items">
            <LinkRow
              icon="hanger"
              title="My items"
              detail="Your listings and your drafts"
              onPress={() => router.push('/my-items')}
            />
            <LinkRow
              icon="heart"
              title="Saved"
              detail="Items and searches that you saved"
              onPress={() => router.push('/saved')}
            />
            {canUseAi && (
              <LinkRow
                icon="needle"
                title="AI for new listings"
                detail={me.ai_allowed ? 'On' : 'Off'}
                onPress={() => router.push('/settings/ai')}
              />
            )}
          </Group>
          <Group title="My preferences">
            <SavedAnswers answers={answers} />
          </Group>
          <Group title="Privacy">
            <LinkRow
              icon="user"
              title="View my profile as others see it"
              onPress={() => router.push(`/students/${me.username}`)}
            />
            <LinkRow
              icon="block"
              title="Blocked students"
              onPress={() => router.push('/settings/blocked')}
            />
            <LinkRow icon="flag" title="My reports" onPress={() => router.push('/cases')} />
          </Group>
        </>
      ) : (
        <Button label="Finish my account" onPress={() => router.push('/join/promises')} />
      )}
      <HelpRows />
      <LinkRow danger icon="logout" title="Log out" onPress={() => setAsks(true)} />
      <ConfirmDialog
        visible={asks}
        title="Would you like to log out?"
        text={
          hasDrafts
            ? 'Your account stays as it is. Your drafts on this phone will be deleted. You need a new code to come back.'
            : 'Your account stays as it is. You need a new code to come back.'
        }
        confirm="Log out"
        cancel="Stay logged in"
        loading={leave.isPending}
        onConfirm={() => leave.mutate()}
        onCancel={() => setAsks(false)}
      />
    </Screen>
  );
}

/** A failed load here must not hide the rest of the profile, such as Log out. */
function SavedAnswers({ answers }: { answers: Answers }) {
  const preferences = usePreferences();
  if (preferences.data) return answers(preferences.data);
  if (!preferences.error) return <AppText color="textSecondary">Loading your answers</AppText>;
  return (
    <View style={styles.problem}>
      <ProblemBanner problem={preferences.error} />
      <Button small look="secondary" label="Try again" onPress={() => void preferences.refetch()} />
    </View>
  );
}

function HelpRows() {
  return (
    <Group title="Help and documents">
      <LinkRow icon="help" title="Help" onPress={() => router.push('/help')} />
      <LinkRow icon="shield" title="Safety center" onPress={() => router.push('/help/safety')} />
      <TeamRow />
      <LinkRow
        icon="info"
        title="Terms of Service"
        onPress={() => router.push('/policies/terms')}
      />
      <LinkRow
        icon="user"
        title="Community Guidelines"
        onPress={() => router.push('/policies/guidelines')}
      />
      <LinkRow
        icon="lock"
        title="Privacy Policy"
        onPress={() => router.push('/policies/privacy')}
      />
    </Group>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View>
      <AppText kind="titleSm" heading>
        {title}
      </AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  person: { alignItems: 'flex-start', gap: space[4], paddingTop: space[16] },
  avatar: {
    width: 88,
    height: 88,
    marginBottom: space[12],
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centered: { alignItems: 'center' },
  problem: { gap: space[12], paddingVertical: space[12] },
});
