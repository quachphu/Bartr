import { contactEmail } from '@bartr/content';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';

import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { Heading } from '@/components/heading';
import { Screen } from '@/components/screen';
import { Timeline } from '@/components/timeline';
import { writeToUs } from '@/lib/contact';
import { goBack } from '@/lib/go-back';
import { logOut } from '@/lib/sign-in';

import { useAccountDraft } from './account-draft';

/** Figma 1.38. It opens only after the right code, so nobody learns who has an account. */
export function NoAccountScreen() {
  const [draft, change] = useAccountDraft();
  const client = useQueryClient();
  const other = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      await logOut();
      client.clear();
      change({ email: '', sentAt: 0 });
      router.replace('/login');
    },
  });

  return (
    <Screen
      footer={
        <>
          <Button
            label="Create an account with this email"
            onPress={() => router.push('/join/age')}
          />
          <Button
            look="quiet"
            label="Use another email"
            loading={other.isPending}
            onPress={() => other.mutate()}
          />
        </>
      }
    >
      <Heading
        title="Welcome to BARTR"
        text={
          draft.email
            ? `There is no account with ${draft.email} yet.`
            : 'There is no account with this email yet.'
        }
      />
      <Banner
        tone="info"
        title="Are you new to BARTR?"
        text="Creating an account takes about two minutes."
      />
    </Screen>
  );
}

/** Figma 1.39. */
export function LostEmailScreen() {
  const write = useMutation({
    networkMode: 'always',
    mutationFn: () => writeToUs('I cannot access my school email'),
  });
  return (
    <Screen
      onBack={goBack}
      footer={
        <>
          <Button label="Contact our team" onPress={() => write.mutate()} />
          <Button look="quiet" label="Back to log in" onPress={() => router.dismissTo('/login')} />
        </>
      }
    >
      <Heading
        title="Can you not access your school email?"
        text="It is needed to log in because it confirms that you are a student."
      />
      <Timeline
        steps={[
          {
            title: 'Use the password page of your school',
            text: 'This helps in most cases',
            state: 'now',
          },
          {
            title: 'Do you still need access? Contact our team',
            text: `Write to ${contactEmail}`,
            state: 'next',
          },
          {
            title: 'We verify your account together',
            text: 'Your account and your exchanges stay as they are',
            state: 'next',
          },
        ]}
      />
      {write.data === false && (
        <Banner
          tone="warning"
          title="We could not open your mail app"
          text={`Please write to ${contactEmail} from any email.`}
        />
      )}
    </Screen>
  );
}
