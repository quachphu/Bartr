import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { CheckboxRow } from '@/components/checkbox-row';
import { Heading } from '@/components/heading';
import { MemberGate } from '@/components/member-gate';
import { ProblemBanner } from '@/components/problem-banner';
import { Screen } from '@/components/screen';
import { forgetData, getMyData, type Forgettable } from '@/lib/backend';
import { deleteAllDrafts } from '@/lib/draft-store';
import { goBack } from '@/lib/go-back';
import { useForget } from '@/lib/queries';
import { forgetSearches } from '@/lib/recent-searches';
import { shareFile } from '@/lib/share-file';

/** Figma 16.17. The phone makes the file, so no private link lies in a mailbox. */
export function DownloadScreen() {
  const title = 'Download my data';
  const download = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      await shareFile('bartr-my-data.json', JSON.stringify(await getMyData(), null, 2));
      return true;
    },
  });
  return (
    <MemberGate title={title}>
      {() => (
        <Screen
          title={title}
          onBack={goBack}
          footer={
            <>
              <ProblemBanner problem={download.error} />
              <Button
                label="Download my data"
                loading={download.isPending}
                onPress={() => download.mutate()}
              />
            </>
          }
        >
          <Heading
            title="Receive a copy of your data"
            text="One file with your profile, sizes, items, saved items, exchanges, the messages and reviews you wrote, and your questions to us."
          />
          {download.data && (
            <Banner
              tone="success"
              title="Your file is ready"
              text="It is private. Please keep it in a safe place."
            />
          )}
          <AppText kind="bodySm" color="textSecondary">
            Messages and names of other students are not in the file, because they belong to them.
            Your photos from exchanges are on the page of each exchange.
          </AppText>
        </Screen>
      )}
    </MemberGate>
  );
}

type Part = Forgettable | 'searches' | 'drafts';
const parts: readonly (readonly [Part, string])[] = [
  ['searches', 'Search history'],
  ['saved_searches', 'Saved searches'],
  ['sizes', 'Sizes and measurements'],
  ['style', 'Style, colors and occasions'],
  ['times', 'Availability and campus places'],
  ['drafts', 'Unpublished drafts and photos'],
];

/** Figma 16.37 and 16.41. */
export function ForgetScreen() {
  const title = 'Delete selected data';
  return <MemberGate title={title}>{() => <Forget title={title} />}</MemberGate>;
}

function Forget({ title }: { title: string }) {
  const [chosen, setChosen] = useState<readonly Part[]>([]);
  const forget = useForget(async () => {
    const onServer = chosen.filter(
      (part): part is Forgettable => part !== 'searches' && part !== 'drafts',
    );
    if (onServer.length > 0) await forgetData(onServer);
    if (chosen.includes('searches')) forgetSearches();
    if (chosen.includes('drafts')) deleteAllDrafts();
  });
  if (forget.isSuccess) {
    const done = () => router.dismissTo('/profile');
    return (
      <Screen onClose={done} footer={<Button label="Done" onPress={done} />}>
        <Heading
          done="check"
          title="The selected data has been deleted"
          text="This cannot be undone. You can add new answers at any time."
        />
      </Screen>
    );
  }
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={forget.error} />
          <Button
            look="danger"
            label="Delete the selected data"
            disabled={chosen.length === 0}
            loading={forget.isPending}
            onPress={() => forget.mutate()}
          />
        </>
      }
    >
      <Heading
        title="What would you like to delete?"
        text="Your account and your open exchanges are not affected."
      />
      <View>
        {parts.map(([part, label]) => (
          <CheckboxRow
            key={part}
            label={label}
            checked={chosen.includes(part)}
            onChange={(on) =>
              setChosen(on ? [...chosen, part] : chosen.filter((other) => other !== part))
            }
          />
        ))}
      </View>
      <AppText kind="bodySm" color="textSecondary">
        Records of completed exchanges stay, because they belong to both students. They are not used
        for suggestions.
      </AppText>
    </Screen>
  );
}
