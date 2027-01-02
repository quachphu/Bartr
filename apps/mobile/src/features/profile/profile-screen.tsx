import { radius, space } from '@bartr/design-tokens';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { LinkRow } from '@/components/list-row';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { TeamRow } from '@/components/team-row';
import type { EarningsSetup, Member } from '@/lib/backend';
import { useEarnings, useMe, useMoney, useStart } from '@/lib/queries';
import { useTheme } from '@/theme/use-theme';

/**
 * The first part of Figma 14.01.
 */
export function ProfileScreen() {
  return (
    <QueryGate query={useMe()} back={false}>
      {(me) => (me === null || me.state === 'new' ? <GuestProfile /> : <MemberProfile me={me} />)}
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

function MemberProfile({ me }: { me: Member }) {
  const theme = useTheme();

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
          </Group>
          <Payments />
          <Group title="My account">
            <LinkRow
              icon="edit"
              title="Edit profile"
              detail="Name, a few words, sizes, style and places"
              onPress={() => router.push('/settings/edit-profile')}
            />
            <LinkRow
              icon="search"
              title="View my profile as others see it"
              onPress={() => router.push(`/students/${me.username}`)}
            />
          </Group>
        </>
      ) : (
        <Button label="Finish my account" onPress={() => router.push('/join/promises')} />
      )}
      <HelpRows />
    </Screen>
  );
}

const earningsWords: Record<EarningsSetup['state'], string> = {
  not_started: 'Needed before you sell or lend',
  not_finished: 'Not finished',
  checking: 'Stripe is checking your details',
  ready: 'Ready to earn',
  action_needed: 'Action needed',
  paused: 'Paused',
  not_available: 'Not available for you yet',
};

/**
 * Only while selling is switched on, so the first version shows nothing that does not work. Who has earnings
 * still finds them after the switch is off.
 */
function Payments() {
  const isOpen = useStart().data?.switches.new_sellers === true;
  const state = useEarnings(isOpen).data?.state;
  const hasMoney = (useMoney().data?.lines.length ?? 0) > 0;
  if (!isOpen && !hasMoney) return null;
  return (
    <Group title="Payments">
      <LinkRow
        icon="card"
        title="Payments"
        detail="What you earned and what you paid"
        onPress={() => router.push('/payments')}
      />
      <LinkRow
        icon="building"
        title="Earnings setup"
        detail={state && earningsWords[state]}
        onPress={() => router.push('/earnings')}
      />
    </Group>
  );
}

function HelpRows() {
  return (
    <Group title="Help and settings">
      <LinkRow icon="help" title="Help" onPress={() => router.push('/help')} />
      <LinkRow icon="shield" title="Safety center" onPress={() => router.push('/help/safety')} />
      <TeamRow />
      <LinkRow
        icon="settings"
        title="Settings"
        detail="Privacy, appearance, policies and your account"
        onPress={() => router.push('/settings')}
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
});
