import { useState } from 'react';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import type { Account } from '@/lib/backend';
import { goBack } from '@/lib/go-back';
import { useAccount, useChangeAccount } from '@/lib/queries';

const title = 'About you';

/** Figma 14.23, the lower half. */
export function AboutMeScreen() {
  return (
    <QueryGate query={useAccount()} title={title}>
      {(account) => <AboutMe account={account} />}
    </QueryGate>
  );
}

function AboutMe({ account }: { account: Account }) {
  const [about, setAbout] = useState(account.about);
  const save = useChangeAccount();
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={save.error} />
          <Button
            label="Save changes"
            loading={save.isPending}
            onPress={() => save.mutate({ about }, { onSuccess: goBack })}
          />
        </>
      }
    >
      <TextField
        multiline
        label="About you, optional"
        help={`Verified students see this on your profile. ${String(160 - about.length)} characters left.`}
        maxLength={160}
        value={about}
        onChangeText={setAbout}
      />
      <AppText kind="bodySm" color="textSecondary">
        Please do not include a phone number, an address or links to payment services. This keeps
        everyone safe.
      </AppText>
    </Screen>
  );
}
