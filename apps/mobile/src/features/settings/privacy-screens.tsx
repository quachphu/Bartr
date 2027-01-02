import type { IconName } from '@bartr/design-tokens';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { LinkRow, SwitchRow } from '@/components/list-row';
import { MemberGate } from '@/components/member-gate';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import type { Account } from '@/lib/backend';
import { enter } from '@/lib/enter';
import { forgetPhone } from '@/lib/forget-phone';
import { goBack } from '@/lib/go-back';
import { dayWords } from '@/lib/item-words';
import { useAccount, useAllowAi, useChangeAccount, useStart } from '@/lib/queries';

function NothingIsSold({ rights = false }: { rights?: boolean }) {
  return (
    <Card tinted>
      <AppText kind="bodyStrong">We do not sell your data</AppText>
      <AppText kind="bodySm">
        We do not show advertising and we do not share your data for advertising.
        {rights && ' You will never receive a lesser service because you use your rights.'}
      </AppText>
    </Card>
  );
}

/** Figma 16.10. */
export function PrivacyScreen() {
  const title = 'Privacy and safety';
  const canUseAi = useStart().data?.switches.ai_drafts === true;
  return (
    <MemberGate title={title}>
      {(me) => (
        <Screen title={title} onBack={goBack}>
          <View>
            <AppText kind="label">You decide</AppText>
            <LinkRow
              icon="user"
              title="What others see"
              onPress={() => router.push('/preferences/visible?opened=change')}
            />
            {canUseAi && (
              <LinkRow
                icon="needle"
                title="AI for new listings"
                detail={me.ai_allowed ? 'On' : 'Off'}
                onPress={() => router.push('/settings/ai')}
              />
            )}
          </View>
          <View>
            <AppText kind="label">Your account</AppText>
            <LogOutEverywhere />
            <LinkRow
              icon="block"
              title="Blocked students"
              onPress={() => router.push('/settings/blocked')}
            />
            <LinkRow icon="flag" title="My reports" onPress={() => router.push('/cases')} />
            <LinkRow
              icon="shield"
              title="Safety center"
              onPress={() => router.push('/help/safety')}
            />
          </View>
          <View>
            <AppText kind="label">Your data</AppText>
            <LinkRow
              icon="lock"
              title="Your data and your rights"
              onPress={() => router.push('/settings/data')}
            />
            <LinkRow
              icon="info"
              title="Privacy Policy"
              onPress={() => router.push('/policies/privacy')}
            />
            <LinkRow
              danger
              icon="trash"
              title="Delete Account"
              onPress={() => router.push('/settings/delete')}
            />
          </View>
          <NothingIsSold />
        </Screen>
      )}
    </MemberGate>
  );
}

/** For a phone that was lost or lent. */
function LogOutEverywhere() {
  const client = useQueryClient();
  const [asks, setAsks] = useState(false);
  const leave = useMutation({
    networkMode: 'always',
    mutationFn: () => forgetPhone(client, true),
    onSuccess: () => enter('/welcome'),
    onError: () => setAsks(false),
  });
  return (
    <>
      <LinkRow
        icon="phone"
        title="Log out on all devices"
        detail="For example, when you lost a phone"
        onPress={() => setAsks(true)}
      />
      <ProblemBanner problem={leave.error} />
      <ConfirmDialog
        visible={asks}
        title="Log out on all devices?"
        text="This phone is logged out too, and the drafts on it are deleted. Another phone can take up to one hour."
        confirm="Log out everywhere"
        cancel="Stay logged in"
        loading={leave.isPending}
        onConfirm={() => leave.mutate()}
        onCancel={() => setAsks(false)}
      />
    </>
  );
}

/** Figma 16.34. */
export function DataScreen() {
  return (
    <MemberGate title="Your data">
      {() => (
        <Screen title="Your data" onBack={goBack}>
          <Heading
            title="Your data belongs to you"
            text="You may use these rights at any time, free of charge."
          />
          <View>
            <LinkRow
              icon="search"
              title="View what we keep"
              detail="Every type of data and the reason for it"
              onPress={() => router.push('/settings/kept')}
            />
            <LinkRow
              icon="download"
              title="Download a copy"
              detail="One file with everything that is yours"
              onPress={() => router.push('/settings/download')}
            />
            <LinkRow
              icon="edit"
              title="Correct my data"
              detail="If something is not accurate"
              onPress={() => router.push('/help/contact?about=data')}
            />
            <LinkRow
              icon="trash"
              title="Delete selected data"
              detail="Without closing your account"
              onPress={() => router.push('/settings/forget')}
            />
            <LinkRow
              icon="checkCircle"
              title="Permissions and consents"
              detail="What you agreed to, and when"
              onPress={() => router.push('/settings/consents')}
            />
          </View>
          <NothingIsSold rights />
          <LinkRow
            danger
            icon="trash"
            title="Delete Account"
            onPress={() => router.push('/settings/delete')}
          />
        </Screen>
      )}
    </MemberGate>
  );
}

const kept: readonly (readonly [IconName, string, string])[] = [
  ['user', 'Full name', 'Private. To know who is responsible for an account'],
  ['tag', 'Preferred name and username', 'To show who shares an item'],
  ['mail', 'School email', 'To confirm that you are a student, and to log you in'],
  ['ruler', 'Sizes, style and availability', 'To suggest items and times. Private'],
  ['camera', 'Items and photos', 'To publish your listings'],
  ['heart', 'Saved items and searches', 'To show them again, and to tell you about new items'],
  ['chat', 'Messages', 'To arrange exchanges, and to review reports'],
  ['exchange', 'Exchanges and their photos', 'To protect both students in a disagreement'],
  ['star', 'Reviews', 'To help other students to trust you'],
  ['flag', 'Reports and questions', 'To answer you, and to keep everybody safe'],
];

/** Figma 16.35. Only what exists in the database today. */
export function KeptScreen() {
  return (
    <Screen title="What we keep" onBack={goBack}>
      <Heading title="What we keep and why" />
      {kept.map(([icon, title, text]) => (
        <InfoRow key={title} icon={icon} title={title} text={text} />
      ))}
      <AppText kind="bodySm" color="textSecondary">
        Only on your phone: your last searches and your drafts. We never collect your date of birth,
        student ID card, a face scan, your contacts or your location.
      </AppText>
    </Screen>
  );
}

const documents: Record<Account['agreements'][number]['document'], [string, IconName]> = {
  terms: ['Terms of Service', 'info'],
  guidelines: ['Community Guidelines', 'user'],
  privacy: ['Privacy Policy', 'lock'],
};

/** Figma 16.39. */
export function ConsentsScreen() {
  const title = 'Permissions and consents';
  return (
    <QueryGate query={useAccount()} title={title}>
      {(account) => (
        <Screen title={title} onBack={goBack}>
          <Heading
            title="What you agreed to"
            text="You can withdraw an optional consent at any time."
          />
          <View>
            <AppText kind="label">Required for your account</AppText>
            {account.agreements.map(({ document, version, agreed_at }) => (
              <LinkRow
                key={`${document} ${version}`}
                icon={documents[document][1]}
                title={documents[document][0]}
                detail={`Version ${version}, ${document === 'privacy' ? 'read' : 'accepted'} on ${dayWords(agreed_at)}`}
                onPress={() => router.push(`/policies/${document}`)}
              />
            ))}
          </View>
          <Optional account={account} />
        </Screen>
      )}
    </QueryGate>
  );
}

function Optional({ account }: { account: Account }) {
  const canUseAi = useStart().data?.switches.ai_drafts === true;
  const allow = useAllowAi();
  const change = useChangeAccount();
  return (
    <View aria-busy={allow.isPending || change.isPending}>
      <AppText kind="label">Optional</AppText>
      <ProblemBanner problem={allow.error ?? change.error} />
      {canUseAi && (
        <SwitchRow
          icon="needle"
          title="Send item photos to our AI partner"
          on={allow.variables ?? account.ai_allowed === true}
          onChange={(on) => {
            if (!allow.isPending) allow.mutate(on);
          }}
        />
      )}
      <SwitchRow
        icon="mail"
        title="News about BARTR by email"
        on={change.isPending ? change.variables.news === true : account.news}
        onChange={(news) => {
          if (!change.isPending) change.mutate({ news });
        }}
      />
    </View>
  );
}
