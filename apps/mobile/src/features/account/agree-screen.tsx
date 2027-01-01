import { space } from '@bartr/design-tokens';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { CheckboxRow } from '@/components/checkbox-row';
import { EmptyState } from '@/components/empty-state';
import { Heading } from '@/components/heading';
import { LinkRow } from '@/components/list-row';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { codeOf, join, type JoinDetails, type Start } from '@/lib/backend';
import { enter } from '@/lib/enter';
import { goBack } from '@/lib/go-back';
import { problemWords } from '@/lib/problem-words';
import { meQuery, startQuery, useStart } from '@/lib/queries';

import { useAccountDraft } from './account-draft';

const barTitle = 'Create your account';
const required = [
  { key: 'terms', label: 'I agree to the Terms of Service' },
  { key: 'guidelines', label: 'I agree to the Community Guidelines' },
  { key: 'privacy', label: 'I have read the Privacy Policy' },
] as const;

/** Figma 1.06. */
export function AgreeScreen() {
  const [draft] = useAccountDraft();
  const start = useStart();
  if (!draft.over18 || !draft.firstName || !draft.lastName || !draft.username) {
    return (
      <Screen title={barTitle} onBack={goBack}>
        <EmptyState
          icon="user"
          title="Please answer the first questions again"
          text="We did not save your answers on this phone."
          action="Start again"
          onAction={() => enter('/join/age')}
        />
      </Screen>
    );
  }
  return (
    <QueryGate query={start} title={barTitle}>
      {({ policies }) =>
        policies ? (
          <AgreeForm policies={policies} />
        ) : (
          <Screen title={barTitle} onBack={goBack}>
            <EmptyState
              icon="clock"
              {...problemWords('policies_missing')}
              action="Look around as a guest"
              onAction={() => enter('/home')}
            />
          </Screen>
        )
      }
    </QueryGate>
  );
}

function AgreeForm({ policies }: { policies: NonNullable<Start['policies']> }) {
  const [draft] = useAccountDraft();
  const client = useQueryClient();
  const [agreed, setAgreed] = useState({ terms: false, guidelines: false, privacy: false });
  const [news, setNews] = useState(false);
  const [tried, setTried] = useState(false);
  const create = useMutation({
    mutationFn: (details: JoinDetails) => join(details),
    networkMode: 'always',
  });
  const code = create.error ? codeOf(create.error) : undefined;
  const usernameIsGone = code === 'username_taken' || code === 'username_invalid';
  const allAgreed = required.every(({ key }) => agreed[key]);

  const submit = async () => {
    setTried(true);
    if (!allAgreed) return;
    try {
      const me = await create.mutateAsync({
        over_18: draft.over18,
        first_name: draft.firstName.trim(),
        last_name: draft.lastName.trim(),
        preferred_name: draft.preferredName.trim(),
        username: draft.username,
        ...policies,
        news,
      });
      client.setQueryData(meQuery.queryKey, me);
      enter(me.state === 'active' ? '/home' : '/join/promises');
    } catch (failure) {
      if (codeOf(failure) !== 'policies_changed') return;
      // The student agrees only to the text that is in force now.
      setAgreed({ terms: false, guidelines: false, privacy: false });
      setTried(false);
      await client.invalidateQueries(startQuery);
    }
  };

  return (
    <Screen
      title={barTitle}
      onBack={goBack}
      footer={
        usernameIsGone ? (
          <Button label="Choose another username" onPress={() => router.back()} />
        ) : (
          <Button
            label="Create my account"
            loading={create.isPending}
            onPress={() => void submit()}
          />
        )
      }
    >
      <Heading
        title="Please review and agree"
        text="You can read each document now or later in your profile."
      />
      <View>
        <AppText kind="titleSm" heading style={styles.group}>
          Required
        </AppText>
        {required.map(({ key, label }) => (
          <CheckboxRow
            key={key}
            label={label}
            checked={agreed[key]}
            missing={tried && !agreed[key]}
            onChange={(on) => setAgreed({ ...agreed, [key]: on })}
          />
        ))}
      </View>
      <View>
        <LinkRow
          title="Terms of Service"
          icon="info"
          onPress={() => router.push('/policies/terms')}
        />
        <LinkRow
          title="Community Guidelines"
          icon="user"
          onPress={() => router.push('/policies/guidelines')}
        />
        <LinkRow
          title="Privacy Policy"
          icon="lock"
          onPress={() => router.push('/policies/privacy')}
        />
      </View>
      <View>
        <AppText kind="titleSm" heading style={styles.group}>
          Optional
        </AppText>
        <CheckboxRow label="Send me news about BARTR by email" checked={news} onChange={setNews} />
        <AppText kind="bodySm" color="textSecondary">
          Your choice does not affect your account. You can change it at any time.
        </AppText>
      </View>
      {tried && !allAgreed && (
        <Banner
          tone="error"
          title="Something is missing"
          text="Please check the three required boxes to create your account."
        />
      )}
      {usernameIsGone ? (
        <Banner
          tone="error"
          title="Another student was faster"
          text="This username was taken a moment ago. Please choose another one."
        />
      ) : (
        <ProblemBanner problem={create.error} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ group: { paddingBottom: space[4] } });
