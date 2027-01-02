import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { CheckboxRow } from '@/components/checkbox-row';
import { CodeField, codeLength } from '@/components/code-field';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { EmptyState } from '@/components/empty-state';
import { Heading } from '@/components/heading';
import { NewCode } from '@/components/new-code';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { codeOf, deleteAccount } from '@/lib/backend';
import { enter } from '@/lib/enter';
import { forgetPhone } from '@/lib/forget-phone';
import { goBack } from '@/lib/go-back';
import { useAccount, useMyExchanges } from '@/lib/queries';
import { sendCode } from '@/lib/sign-in';

const title = 'Delete Account';
const keep = () => router.dismissTo('/profile');

/** Figma 16.19 and 16.22. */
export function DeleteScreen() {
  return (
    <QueryGate query={useMyExchanges()} title={title}>
      {({ exchanges }) => {
        const open = exchanges.filter(({ state }) => state === 'open').length;
        return open > 0 ? <OpenFirst open={open} /> : <WhatHappens />;
      }}
    </QueryGate>
  );
}

function OpenFirst({ open }: { open: number }) {
  return (
    <Screen title={title} onBack={goBack}>
      <EmptyState
        icon="exchange"
        title="Please complete your exchanges first"
        text={`${open === 1 ? 'One student is' : `${String(open)} students are`} counting on you. You can delete your account as soon as ${open === 1 ? 'this exchange is' : 'these exchanges are'} complete or cancelled.`}
        action="Go to my exchanges"
        onAction={() => enter('/exchanges')}
      />
    </Screen>
  );
}

function WhatHappens() {
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <>
          <Button
            look="danger"
            label="Continue to delete"
            onPress={() => router.push('/settings/delete-why')}
          />
          <Button look="quiet" label="Keep my account" onPress={keep} />
        </>
      }
    >
      <Heading
        title={title}
        text="We are sorry to see you go. You may delete your account at any time."
      />
      <Card tinted>
        <AppText kind="bodyStrong">We will delete</AppText>
        <AppText kind="bodySm">
          Your name, email, items, photos of your listings, saved items, sizes, preferences,
          messages and the reviews about you.
        </AppText>
      </Card>
      <Card tinted>
        <AppText kind="bodyStrong">What stays, without your name</AppText>
        <AppText kind="bodySm">
          The record and photos of finished exchanges, because the other student needs them. The
          reviews that you wrote. Reports about safety, because they help us to protect others.
        </AppText>
      </Card>
      <AppText kind="bodySm" color="textSecondary">
        If your account is paused, it stays paused when you join again with the same email. For
        this, we keep a code that is made from your email, but not the email itself.
      </AppText>
      <Button
        underlined
        look="quiet"
        label="Download a copy first"
        onPress={() => router.push('/settings/download')}
      />
    </Screen>
  );
}

const reasons = {
  moving: 'I am graduating or moving away',
  privacy: 'I have privacy concerns',
  other_service: 'I found another service',
  bad_experience: 'I had a difficult experience',
  other: 'Another reason',
};

/** Figma 16.42 and 16.20. */
export function DeleteWhyScreen() {
  const account = useAccount();
  return (
    <QueryGate query={account} title={title}>
      {({ email }) => <Why email={email} />}
    </QueryGate>
  );
}

function Why({ email }: { email: string }) {
  const [why, setWhy] = useState<readonly string[]>([]);
  const [asks, setAsks] = useState(false);
  const send = useMutation({
    networkMode: 'always',
    mutationFn: () => sendCode(email),
    onSuccess: () => {
      setAsks(false);
      router.push(`/settings/delete-code?why=${why.join(',')}&sent=${String(Date.now())}`);
    },
    onError: () => setAsks(false),
  });
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={send.error} />
          <Button look="danger" label="Delete Account" onPress={() => setAsks(true)} />
          <Button
            look="quiet"
            label="Contact our team"
            onPress={() => router.push('/help/contact')}
          />
        </>
      }
    >
      <Heading
        title="May we ask why?"
        text="This is optional and helps us to improve. We save it without your name."
      />
      <View>
        {Object.entries(reasons).map(([reason, label]) => (
          <CheckboxRow
            key={reason}
            label={label}
            checked={why.includes(reason)}
            onChange={(on) =>
              setWhy(on ? [...why, reason] : why.filter((other) => other !== reason))
            }
          />
        ))}
      </View>
      <AppText kind="bodySm" color="textSecondary">
        If something went wrong, our team would be glad to help you. You can also continue without
        contacting us.
      </AppText>
      <ConfirmDialog
        visible={asks}
        title="Please confirm the deletion"
        text="This cannot be undone. We will send a code to your school email to confirm that it is you."
        confirm="Send code"
        cancel="Keep my account"
        loading={send.isPending}
        onConfirm={() => send.mutate()}
        onCancel={() => {
          setAsks(false);
          keep();
        }}
      />
    </Screen>
  );
}

/** Figma 16.43. */
export function DeleteCodeScreen() {
  const { why = '', sent = '0' } = useLocalSearchParams<{ why?: string; sent?: string }>();
  return (
    <QueryGate query={useAccount()} title={title}>
      {({ email }) => (
        <EnterCode email={email} why={why.split(',').filter(Boolean)} sent={Number(sent)} />
      )}
    </QueryGate>
  );
}

type EnterCodeProps = { email: string; why: readonly string[]; sent: number };

function EnterCode({ email, why, sent }: EnterCodeProps) {
  const client = useQueryClient();
  const [code, setCode] = useState('');
  const [sentAt, setSentAt] = useState(sent);
  const again = useMutation({
    networkMode: 'always',
    mutationFn: () => sendCode(email),
    onSuccess: () => setSentAt(Date.now()),
  });
  const remove = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      await deleteAccount(code, why);
      await forgetPhone(client);
    },
    onSuccess: () => enter('/goodbye'),
    onError: () => setCode(''),
  });
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={remove.error ?? again.error} />
          <Button
            look="danger"
            label="Delete my account"
            disabled={code.length < codeLength}
            loading={remove.isPending}
            onPress={() => remove.mutate()}
          />
          <Button look="quiet" label="Keep my account" onPress={keep} />
        </>
      }
    >
      <Heading
        title="Please enter your code"
        text={`We sent a ${String(codeLength)}-digit code to ${email}. Your account will be deleted after you confirm.`}
      />
      <CodeField
        value={code}
        onChange={setCode}
        wrong={remove.error !== null && codeOf(remove.error) === 'wrong_code' && code === ''}
      />
      <NewCode
        key={sentAt}
        sentAt={sentAt}
        loading={again.isPending}
        onPress={() => again.mutate()}
      />
    </Screen>
  );
}

/** Figma 16.21. */
export function GoodbyeScreen() {
  const close = () => enter('/welcome');
  return (
    <Screen onClose={close}>
      <EmptyState
        icon="check"
        title="Your account has been deleted"
        text="Thank you for being part of BARTR. You are always welcome to come back."
        action="Close"
        onAction={close}
      />
    </Screen>
  );
}
