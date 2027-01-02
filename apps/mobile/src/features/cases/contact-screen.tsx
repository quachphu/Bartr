import { Redirect, router } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ChipGroup } from '@/components/chip-group';
import { Heading } from '@/components/heading';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { askTeam, type Case, type QuestionKind } from '@/lib/backend';
import { topics } from '@/lib/case-words';
import { goBack } from '@/lib/go-back';
import { newKey } from '@/lib/new-key';
import { useCaseAction, useCases } from '@/lib/queries';

const forms: Record<
  QuestionKind,
  { bar: string; title: string; text: string; field: string; hint: string; send: string }
> = {
  help: {
    bar: 'Contact our team',
    title: 'How can we help?',
    text: 'A person reads every message.',
    field: 'Your message',
    hint: 'Please describe what happened',
    send: 'Send',
  },
  data: {
    bar: 'Correct my data',
    title: 'What would you like us to correct?',
    text: 'You can change most details yourself in your profile. Please use this form for the rest.',
    field: 'What is not accurate?',
    hint: 'For example: this exchange has the wrong date',
    send: 'Send my request',
  },
  review: {
    bar: 'Ask for a review',
    title: 'Please tell us your view',
    text: 'It will be read by a person who did not make the first decision.',
    field: 'What happened?',
    hint: 'For example: my bus was late, and I told the other student',
    send: 'Send',
  },
};

type ContactProps = { kind: QuestionKind; exchange?: string };

/** Figma 17.10, 16.36 and 18.05: one form, three reasons to write. `exchange`: its number, so nobody looks for it. */
export function ContactScreen({ kind, exchange }: ContactProps) {
  const cases = useCases(kind === 'review');
  if (kind !== 'review') return <Contact kind={kind} {...(exchange && { exchange })} />;
  return (
    <QueryGate query={cases} title={forms.review.bar}>
      {(all) => <AskForReview cases={all} />}
    </QueryGate>
  );
}

/** One open question about a paused account is enough. */
function AskForReview({ cases }: { cases: readonly Case[] }) {
  const open = cases.find(({ kind, state }) => kind === 'review' && state === 'open');
  return open ? <Redirect href={`/cases/${open.id}`} /> : <Contact kind="review" />;
}

function Contact({ kind, exchange }: ContactProps) {
  const { bar, title, text, field, hint, send: label } = forms[kind];
  const names = Object.keys(topics[kind]);
  const [key] = useState(newKey);
  const [topic, setTopic] = useState(
    exchange ? 'An exchange' : names.length === 1 ? names[0] : undefined,
  );
  const [words, setWords] = useState(exchange ? `Exchange D-${exchange}: ` : '');
  const send = useCaseAction((chosen: string) => askTeam(key, kind, chosen, words));
  const chosen = topics[kind][topic ?? ''];
  return (
    <Screen
      title={bar}
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={send.error} />
          <Button
            label={label}
            disabled={!chosen || words.trim() === ''}
            loading={send.isPending}
            onPress={() =>
              chosen &&
              send.mutate(chosen, { onSuccess: ({ id }) => router.replace(`/cases/${id}`) })
            }
          />
        </>
      }
    >
      <Heading title={title} text={text} />
      {names.length > 1 && (
        <ChipGroup
          single
          label="What is it about?"
          options={names}
          selected={topic ? [topic] : []}
          onChange={([answer]) => setTopic(answer)}
        />
      )}
      <TextField
        multiline
        label={field}
        placeholder={hint}
        maxLength={2000}
        value={words}
        onChangeText={setWords}
      />
      <AppText kind="bodySm" color="textSecondary">
        You can add pictures on the next page. Please never send us a password, a code or a card
        number.
      </AppText>
    </Screen>
  );
}
