import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Heading } from '@/components/heading';
import { OptionCard } from '@/components/option-card';
import { ProblemBanner } from '@/components/problem-banner';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { sendReport, type Reported, type ReportReason } from '@/lib/backend';
import { reportReasons } from '@/lib/case-words';
import { answerTime } from '@/lib/contact';
import { enter } from '@/lib/enter';
import { goBack } from '@/lib/go-back';
import { newKey } from '@/lib/new-key';
import { useCaseAction, useMe } from '@/lib/queries';
import { optionStyles } from '@/theme/option-styles';

type ReportScreenProps = { item?: string; student?: string; chat?: string };

/** Figma 17.13, 17.14, 17.42 and 17.43: about an item, a student or a chat. */
export function ReportScreen({ item, student, chat }: ReportScreenProps) {
  const about: Reported | undefined = item
    ? { item_id: item }
    : student
      ? { username: student }
      : chat
        ? { chat_id: chat }
        : undefined;
  if (about) return <Report about={about} />;
  return (
    <Screen title="Report" onBack={goBack}>
      <EmptyState
        icon="flag"
        title="What would you like to report?"
        text="Please open the item, the student or the chat, and select Report in its options."
        action="Go to Home"
        onAction={() => enter('/home')}
      />
    </Screen>
  );
}

function Report({ about }: { about: Reported }) {
  const isMember = useMe().data?.state === 'active';
  const [key] = useState(newKey);
  const [reason, setReason] = useState<ReportReason>();
  const [words, setWords] = useState('');
  const send = useCaseAction((chosen: ReportReason) => sendReport(key, about, chosen, words));

  if (send.data) {
    const { id, number } = send.data;
    return (
      <Screen
        onClose={() => enter('/home')}
        footer={
          <>
            <Button label="Go to Home" onPress={() => enter('/home')} />
            {isMember && (
              <Button
                look="quiet"
                label="Add photos or view my report"
                onPress={() => router.replace(`/cases/${id}`)}
              />
            )}
          </>
        }
      >
        <Heading
          done="check"
          title="Thank you. We received your report"
          text={`Your reference number is ${number}. A member of our team will read it, ${answerTime}.${
            isMember && 'item_id' in about
              ? ' You do not see this item in your lists any more.'
              : ''
          }`}
        />
      </Screen>
    );
  }
  return (
    <Screen
      title="Report"
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={send.error} />
          <Button
            label="Send report"
            disabled={!reason}
            loading={send.isPending}
            onPress={() => reason && send.mutate(reason)}
          />
        </>
      }
    >
      <Heading
        title="What would you like to report?"
        text="Your report is confidential. We never reveal who sent it."
      />
      <View accessibilityRole="radiogroup" style={optionStyles.list}>
        {reportReasons.map(({ value, title, icon }) => (
          <OptionCard
            key={value}
            single
            icon={icon}
            title={title}
            selected={reason === value}
            onPress={() => setReason(value)}
          />
        ))}
        <OptionCard
          single
          icon="lock"
          title="Private image of me or another person"
          text="We review these first"
          selected={false}
          onPress={() => router.push('/report/image')}
        />
      </View>
      <TextField
        multiline
        label="What happened? (optional)"
        placeholder="A short description helps us"
        maxLength={2000}
        value={words}
        onChangeText={setWords}
      />
    </Screen>
  );
}
