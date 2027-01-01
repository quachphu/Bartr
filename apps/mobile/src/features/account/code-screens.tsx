import { space } from '@bartr/design-tokens';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { CheckboxRow } from '@/components/checkbox-row';
import { CodeField, codeLength } from '@/components/code-field';
import { EmptyState } from '@/components/empty-state';
import { Heading } from '@/components/heading';
import { Icon } from '@/components/icon';
import { ProblemBanner } from '@/components/problem-banner';
import { Screen } from '@/components/screen';
import { codeOf, type Me } from '@/lib/backend';
import { enter } from '@/lib/enter';
import { goBack } from '@/lib/go-back';
import { meQuery } from '@/lib/queries';
import { checkCode, codeLifeMs, sendCode } from '@/lib/sign-in';
import { useSecondsUntil } from '@/lib/use-clock';

import { useAccountDraft } from './account-draft';

const waitBeforeNewCodeMs = 60_000;
const mostTries = 5;

/** Figma 1.03, 1.35 and 1.36. */
export function JoinCodeScreen() {
  return <CodeForm purpose="join" />;
}

/** Figma 1.31. */
export function LogInCodeScreen() {
  return <CodeForm purpose="login" />;
}

const nextPlace = (purpose: 'join' | 'login', state: Me['state']): Href => {
  if (state === 'active') return '/home';
  if (state === 'promises') return '/join/promises';
  return purpose === 'join' ? '/join/name' : '/login/new';
};

function CodeForm({ purpose }: { purpose: 'join' | 'login' }) {
  const [draft, change] = useAccountDraft();
  const client = useQueryClient();
  const [code, setCode] = useState('');
  const [stay, setStay] = useState(true);
  const [tries, setTries] = useState(0);
  const [trouble, setTrouble] = useState<'wrong' | 'expired'>();

  const check = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      await checkCode(draft.email, code, stay);
      return client.fetchQuery({ ...meQuery, staleTime: 0 });
    },
  });
  const again = useMutation({
    mutationFn: (address: string) => sendCode(address),
    networkMode: 'always',
  });

  if (!draft.email) return <StartAgain purpose={purpose} />;

  const submit = async () => {
    try {
      const me = await check.mutateAsync();
      if (me) {
        const place = nextPlace(purpose, me.state);
        if (place === '/home') enter(place);
        else router.replace(place);
      }
    } catch (failure) {
      if (codeOf(failure) !== 'wrong_code') return;
      check.reset();
      setCode('');
      setTries(tries + 1);
      setTrouble(Date.now() - draft.sentAt > codeLifeMs ? 'expired' : 'wrong');
    }
  };
  const sendAgain = async () => {
    try {
      await again.mutateAsync(draft.email);
    } catch {
      return; // The banner explains it.
    }
    change({ sentAt: Date.now() });
    setCode('');
    setTries(0);
    setTrouble(undefined);
    check.reset();
  };

  const triesLeft = mostTries - tries;
  const needsNewCode = trouble === 'expired' || triesLeft === 0;
  const mainLabel = purpose === 'join' ? 'Continue' : 'Log in';

  return (
    <Screen
      onBack={goBack}
      footer={
        <>
          {needsNewCode ? (
            <Button
              label="Send a new code"
              loading={again.isPending}
              onPress={() => void sendAgain()}
            />
          ) : (
            <Button
              label={mainLabel}
              loading={check.isPending}
              disabled={code.length < codeLength}
              onPress={() => void submit()}
            />
          )}
          {purpose === 'login' && (
            <Button
              look="quiet"
              label="I cannot access this email"
              onPress={() => router.push('/login/help')}
            />
          )}
        </>
      }
    >
      <Heading
        title="Please enter your code"
        text={`We sent a ${String(codeLength)}-digit code to ${draft.email}.`}
      />
      <CodeField value={code} onChange={setCode} wrong={trouble === 'wrong' && code === ''} />
      {trouble === 'wrong' && !needsNewCode && (
        <View accessible accessibilityRole="alert" style={styles.wrong}>
          <Icon name="alert" size={20} color="statusErrorText" />
          <AppText kind="bodySm" color="statusErrorText" style={styles.fill}>
            {`This code is not correct. You have ${String(triesLeft)} ${triesLeft === 1 ? 'attempt' : 'attempts'} left.`}
          </AppText>
        </View>
      )}
      {trouble === 'expired' && (
        <Banner
          tone="warning"
          title="This code has expired"
          text="A code is valid for 10 minutes. Please request a new one and use the most recent email."
        />
      )}
      {trouble === 'wrong' && needsNewCode && (
        <Banner
          tone="warning"
          title="Please request a new code"
          text="This code was entered incorrectly five times."
        />
      )}
      <ProblemBanner problem={check.error ?? again.error} />
      <View style={styles.help}>
        {!needsNewCode && (
          <NewCode
            key={draft.sentAt}
            from={draft.sentAt + waitBeforeNewCodeMs}
            loading={again.isPending}
            onPress={() => void sendAgain()}
          />
        )}
        <Button small look="quiet" label="Change email" onPress={goBack} />
      </View>
      {purpose === 'login' && (
        <CheckboxRow label="Stay logged in on this phone" checked={stay} onChange={setStay} />
      )}
    </Screen>
  );
}

type NewCodeProps = { from: number; loading: boolean; onPress: () => void };

function NewCode({ from, loading, onPress }: NewCodeProps) {
  const seconds = useSecondsUntil(from);
  if (seconds === 0) {
    return (
      <Button small look="quiet" label="Send a new code" loading={loading} onPress={onPress} />
    );
  }
  return (
    <AppText kind="bodySm" color="textSecondary" style={styles.wait}>
      {`New code in ${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, '0')}`}
    </AppText>
  );
}

/** The phone closed the app in the middle. The typed email is gone, so the form starts again. */
function StartAgain({ purpose }: { purpose: 'join' | 'login' }) {
  return (
    <Screen onBack={goBack}>
      <EmptyState
        icon="mail"
        title="Please enter your email again"
        text="We did not save it on this phone."
        action="Enter my email"
        onAction={() => router.replace(purpose === 'join' ? '/join/email' : '/login')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrong: { flexDirection: 'row', gap: space[8] },
  fill: { flex: 1 },
  help: { gap: space[4] },
  wait: { paddingVertical: space[12] },
});
