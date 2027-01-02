import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { FactRow, LinkRow } from '@/components/list-row';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { codeOf, type Account } from '@/lib/backend';
import { goBack } from '@/lib/go-back';
import { problemWords } from '@/lib/problem-words';
import { useAccount, useChangeAccount } from '@/lib/queries';

/** Figma 16.02. */
export function PersonalScreen() {
  const title = 'Personal information';
  return (
    <QueryGate query={useAccount()} title={title}>
      {(account) => (
        <Screen title={title} onBack={goBack}>
          <View>
            <AppText kind="label">Private. Never shown to other students</AppText>
            <LinkRow
              icon="user"
              title="Full name"
              detail={`${account.first_name} ${account.last_name}`}
              onPress={() => router.push('/settings/full-name')}
            />
            <FactRow icon="mail" title="School email" detail={account.email} />
          </View>
          <View>
            <AppText kind="label">Shown to verified students</AppText>
            <LinkRow
              icon="user"
              title="Preferred name"
              detail={account.preferred_name}
              onPress={() => router.push('/settings/shown-name')}
            />
            <LinkRow
              icon="tag"
              title="Username"
              detail={`@${account.username}`}
              onPress={() => router.push('/settings/shown-name')}
            />
          </View>
          <View>
            <AppText kind="label">What you confirmed</AppText>
            <FactRow icon="shield" title="Student status" detail={`Confirmed, ${account.campus}`} />
            <FactRow icon="checkCircle" title="Age" detail="18 or older" />
          </View>
          <Card tinted>
            <AppText kind="bodyStrong">We do not ask for</AppText>
            <AppText kind="bodySm">
              Your date of birth, home address, student ID card or a face scan.
            </AppText>
          </Card>
          <Button
            underlined
            look="quiet"
            label="Something else is not accurate"
            onPress={() => router.push('/help/contact?about=data')}
          />
        </Screen>
      )}
    </QueryGate>
  );
}

/** Figma 16.44. */
export function FullNameScreen() {
  return (
    <QueryGate query={useAccount()} title="Full name">
      {(account) => <FullName account={account} />}
    </QueryGate>
  );
}

function FullName({ account }: { account: Account }) {
  const [first, setFirst] = useState(account.first_name);
  const [last, setLast] = useState(account.last_name);
  const save = useChangeAccount();
  return (
    <Screen
      title="Full name"
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={save.error} />
          <Button
            label="Save changes"
            disabled={first.trim() === '' || last.trim() === ''}
            loading={save.isPending}
            onPress={() =>
              save.mutate({ first_name: first, last_name: last }, { onSuccess: goBack })
            }
          />
        </>
      }
    >
      <TextField
        label="Legal first name"
        autoComplete="given-name"
        maxLength={40}
        value={first}
        onChangeText={setFirst}
      />
      <TextField
        label="Legal last name"
        autoComplete="family-name"
        maxLength={40}
        value={last}
        onChangeText={setLast}
      />
      <AppText kind="bodySm" color="textSecondary">
        Other students never see your full name.
      </AppText>
    </Screen>
  );
}

/** The name and the username that other students see. */
export function ShownNameScreen() {
  const title = 'Name and username';
  return (
    <QueryGate query={useAccount()} title={title}>
      {(account) => <ShownName title={title} account={account} />}
    </QueryGate>
  );
}

function ShownName({ title, account }: { title: string; account: Account }) {
  const [name, setName] = useState(account.preferred_name);
  const [username, setUsername] = useState(account.username);
  const save = useChangeAccount();
  const code = save.error ? codeOf(save.error) : '';
  const isUsername = code.startsWith('username_');
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={isUsername ? undefined : save.error} />
          <Button
            label="Save changes"
            disabled={name.trim() === '' || username === ''}
            loading={save.isPending}
            onPress={() => save.mutate({ preferred_name: name, username }, { onSuccess: goBack })}
          />
        </>
      }
    >
      <TextField
        label="Preferred name"
        help="Verified students see this name."
        maxLength={40}
        value={name}
        onChangeText={setName}
      />
      <TextField
        label="Username"
        before="@"
        help="You may change it once every 30 days."
        problem={isUsername ? problemWords(code).text : undefined}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={21}
        value={username}
        onChangeText={(text) => {
          save.reset();
          setUsername(text.replace(/^@/, '').trim().toLowerCase());
        }}
      />
    </Screen>
  );
}
