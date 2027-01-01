import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';

import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { Heading } from '@/components/heading';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { codeOf, type Start } from '@/lib/backend';
import { openWebsite } from '@/lib/contact';
import { enter } from '@/lib/enter';
import { goBack } from '@/lib/go-back';
import { useStart } from '@/lib/queries';
import { checkSchoolEmail, type SchoolEmailAnswer } from '@/lib/school-email';
import { sendCode } from '@/lib/sign-in';

import { useAccountDraft } from './account-draft';

type Purpose = 'join' | 'login';

const headings = {
  join: {
    title: 'Please enter your school email',
    text: 'This confirms that you are a student. Other students never see it.',
  },
  login: { title: 'Welcome back', text: 'Please use the school email of your account.' },
};

/** Figma 1.02, 1.30, 1.33 and 1.34. */
export function EmailScreen({ purpose }: { purpose: Purpose }) {
  const start = useStart();
  return (
    <QueryGate query={start}>{(data) => <EmailForm purpose={purpose} start={data} />}</QueryGate>
  );
}

function EmailForm({ purpose, start }: { purpose: Purpose; start: Start }) {
  const [draft, change] = useAccountDraft();
  const [email, setEmail] = useState(draft.email);
  const [answer, setAnswer] = useState<SchoolEmailAnswer>();
  const send = useMutation({
    mutationFn: (address: string) => sendCode(address),
    networkMode: 'always',
  });

  const openCampuses = start.campuses.filter(({ is_open }) => is_open);
  const ending = openCampuses.flatMap(({ email_endings }) => email_endings)[0];
  const problem = {
    empty: 'Please enter your school email.',
    not_a_school_email: `Please use your school email.${ending ? ` It ends in ${ending}.` : ''}`,
  }[answer as string];

  const submit = async () => {
    const check = checkSchoolEmail(email, start.campuses);
    setAnswer(check);
    if (check !== 'ok') return;
    try {
      await send.mutateAsync(email);
      change({ email: email.trim().toLowerCase(), sentAt: Date.now() });
      router.push(purpose === 'join' ? '/join/code' : '/login/code');
    } catch (failure) {
      // The backend has the last word about the address.
      const code = codeOf(failure);
      if (code === 'not_a_school_email' || code === 'campus_not_open') {
        setAnswer(code);
        send.reset();
      }
    }
  };

  if (answer === 'campus_not_open') {
    return (
      <Screen
        onBack={() => setAnswer(undefined)}
        footer={
          <>
            <Button label="Browse items" onPress={() => enter('/home')} />
            <Button
              look="secondary"
              label="Inform me when it opens"
              onPress={() => void openWebsite()}
            />
          </>
        }
      >
        <Heading title="What is your school email?" text={email.trim()} />
        <Banner
          tone="info"
          title="BARTR is not available at your school yet"
          text="BARTR begins at one campus. You are welcome to browse, or we can inform you when your school is added."
        />
      </Screen>
    );
  }

  return (
    <Screen
      onBack={goBack}
      footer={
        <>
          <Button
            label="Send code"
            loading={send.isPending}
            disabled={problem !== undefined}
            onPress={() => void submit()}
          />
          {purpose === 'login' && (
            <Button
              look="quiet"
              label="I would like to create an account"
              onPress={() => router.push('/join/age')}
            />
          )}
        </>
      }
    >
      <Heading {...headings[purpose]} />
      <TextField
        label="School email"
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          setAnswer(undefined);
        }}
        placeholder={ending && `you@${ending}`}
        help="We will send you a code. No password is needed."
        problem={problem}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        inputMode="email"
        enterKeyHint="send"
        onSubmitEditing={() => void submit()}
      />
      <ProblemBanner problem={send.error} />
    </Screen>
  );
}
