import { router } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/button';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import type { Account } from '@/lib/backend';
import { goBack } from '@/lib/go-back';
import { useAccount, useChangeAccount } from '@/lib/queries';

import { EarningsGate, title } from './earnings-gate';

/** Figma 15.23, before the form: a name that the bank does not know is the most usual problem later. */
export function NameScreen() {
  const account = useAccount();
  return (
    <EarningsGate>
      {() => (
        <QueryGate query={account} title={title}>
          {(data) => <NameForm account={data} />}
        </QueryGate>
      )}
    </EarningsGate>
  );
}

function NameForm({ account }: { account: Account }) {
  const [first, setFirst] = useState(account.first_name);
  const [last, setLast] = useState(account.last_name);
  const save = useChangeAccount();
  const openForm = () => router.push('/earnings/form');
  const isSame = first.trim() === account.first_name && last.trim() === account.last_name;
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={save.error} />
          <Button look="quiet" label="Do it later" onPress={() => router.dismissTo('/profile')} />
          <Button
            label="Continue"
            disabled={first.trim() === '' || last.trim() === ''}
            loading={save.isPending}
            onPress={() =>
              isSame
                ? openForm()
                : save.mutate({ first_name: first, last_name: last }, { onSuccess: openForm })
            }
          />
        </>
      }
    >
      <Heading
        title="Is this your legal name?"
        text="We have filled it in for you. Please correct it if necessary."
      />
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
      <InfoRow
        icon="building"
        title="Use the same name as at your bank"
        text="A nickname can delay your payment."
      />
      <InfoRow
        icon="lock"
        title="Other students do not see this name"
        text="It is shared only with Stripe."
      />
    </Screen>
  );
}
