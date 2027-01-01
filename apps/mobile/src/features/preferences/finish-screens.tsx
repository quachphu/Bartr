import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { FactRow } from '@/components/list-row';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { enter } from '@/lib/enter';
import { goBack } from '@/lib/go-back';
import { useMe, usePreferences } from '@/lib/queries';

import { AnswerRows } from './answer-rows';

/** Figma 1.28. */
export function ReviewScreen() {
  const me = useMe().data;
  return (
    <QueryGate query={usePreferences()}>
      {(preferences) => (
        <Screen
          title="Your preferences"
          onBack={goBack}
          footer={
            <Button label="Everything is correct" onPress={() => enter('/preferences/done')} />
          }
        >
          <Heading
            title="Please review your details"
            text="Your preferences can be changed later in your profile."
          />
          <View>
            {me && me.state !== 'new' && (
              <>
                <FactRow icon="user" title="Name shown to others" detail={me.preferred_name} />
                <FactRow icon="tag" title="Username" detail={`@${me.username}`} />
              </>
            )}
            <AnswerRows preferences={preferences} />
          </View>
        </Screen>
      )}
    </QueryGate>
  );
}

/** Figma 1.29. It suggests only what exists in the app today. */
export function DoneScreen() {
  const me = useMe().data;
  const name = me && me.state !== 'new' ? `, ${me.preferred_name}` : '';
  return (
    <Screen
      footer={
        <>
          <Button label="Go to Home" onPress={() => enter('/home')} />
          <Button look="quiet" label="View my profile" onPress={() => enter('/profile')} />
        </>
      }
    >
      <Heading
        done="check"
        title={`You are all set${name}`}
        text="Thank you. Your account is ready and your school email is verified."
      />
      <Card>
        <AppText kind="titleSm" heading>
          Good to know
        </AppText>
        <InfoRow
          icon="help"
          title="Need a reminder?"
          text="The tour is always available in your profile"
        />
      </Card>
    </Screen>
  );
}
