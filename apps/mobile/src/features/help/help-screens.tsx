import { answerOf, findAnswers } from '@bartr/content';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { LinkRow } from '@/components/list-row';
import { Screen } from '@/components/screen';
import { TeamRow } from '@/components/team-row';
import { TextField } from '@/components/text-field';
import { answerTime } from '@/lib/contact';
import { goBack } from '@/lib/go-back';
import { useStart } from '@/lib/queries';

/** Figma 17.01 and 17.03. */
export function HelpScreen() {
  const [search, setSearch] = useState('');
  const switches = useStart().data?.switches;
  const found = findAnswers(search, switches ?? { paid_deals: false, borrowing: false });
  return (
    <Screen title="Help" onBack={goBack}>
      <TextField
        label="Search help"
        placeholder="For example: meet"
        returnKeyType="search"
        value={search}
        onChangeText={setSearch}
      />
      {found.length === 0 && (
        <AppText color="textSecondary">
          We have no answer with these words. Our team is glad to help you.
        </AppText>
      )}
      {found.map(({ title, answers }) => (
        <View key={title}>
          <AppText kind="titleSm" heading>
            {title}
          </AppText>
          {Object.entries(answers).map(([id, { question }]) => (
            <LinkRow
              key={id}
              icon="help"
              title={question}
              onPress={() => router.push(`/help/${id}`)}
            />
          ))}
        </View>
      ))}
      <View>
        <AppText kind="titleSm" heading>
          More help
        </AppText>
        <LinkRow icon="refresh" title="Guide to BARTR" onPress={() => router.push('/tour/ways')} />
        <LinkRow icon="shield" title="Safety center" onPress={() => router.push('/help/safety')} />
      </View>
      <View>
        <AppText kind="titleSm" heading>
          Speak with our team
        </AppText>
        <AppText kind="bodySm" color="textSecondary">
          {`Our team answers every message, ${answerTime}.`}
        </AppText>
        <TeamRow />
      </View>
    </Screen>
  );
}

/** Figma 17.02. */
export function AnswerScreen({ id }: { id: string }) {
  const answer = answerOf(id);
  const [helped, setHelped] = useState(false);
  if (!answer) {
    return (
      <Screen title="Help" onBack={goBack}>
        <EmptyState
          icon="help"
          title="This answer does not exist any more"
          text="Please look at the other answers."
          action="Open Help"
          onAction={() => router.replace('/help')}
        />
      </Screen>
    );
  }
  return (
    <Screen title="Help" onBack={goBack}>
      <Heading title={answer.question} />
      {answer.text.map((words) => (
        <AppText key={words}>{words}</AppText>
      ))}
      <AppText kind="bodyStrong">
        {helped ? 'We are glad that this helped.' : 'Did this help?'}
      </AppText>
      {!helped && (
        <View>
          <Button small look="secondary" label="Yes" onPress={() => setHelped(true)} />
        </View>
      )}
      <TeamRow />
    </Screen>
  );
}

/** Figma 17.12. */
export function SafetyScreen() {
  return (
    <Screen title="Safety" onBack={goBack}>
      <Banner
        tone="warning"
        title="If you are in danger, call 911"
        text="BARTR is not an emergency service."
      />
      <AppText kind="titleSm" heading>
        Before and at the meetup
      </AppText>
      <InfoRow
        icon="pin"
        title="Stay in public places"
        text="Please choose a place from our list, in the daytime."
      />
      <InfoRow
        icon="share"
        title="Inform a friend"
        text="Share the plan from the page of your meetup."
      />
      <InfoRow
        icon="search"
        title="Check first, then scan"
        text="The scan completes the exchange."
      />
      <InfoRow
        icon="card"
        title="Pay only in BARTR"
        text="If someone asks you to pay in another way, please report it."
      />
      <View>
        <AppText kind="label">Get help</AppText>
        <LinkRow
          icon="flag"
          title="Report a person or an item"
          onPress={() => router.push('/help/report')}
        />
        <LinkRow icon="block" title="Block a student" onPress={() => router.push('/help/block')} />
        <LinkRow
          icon="lock"
          title="Private image of me"
          onPress={() => router.push('/report/image')}
        />
      </View>
    </Screen>
  );
}
