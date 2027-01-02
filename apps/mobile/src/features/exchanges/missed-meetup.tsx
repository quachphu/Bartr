import { router } from 'expo-router';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ExchangeMessage } from '@/components/exchange-message';
import { Heading } from '@/components/heading';
import { HelpRow } from '@/components/help-row';
import { LinkRow } from '@/components/list-row';
import { Screen } from '@/components/screen';
import type { Exchange } from '@/lib/backend';
import { enter } from '@/lib/enter';

/** Figma 8.13, 12.33 and 12.35. */
export function MissedMeetup({ exchange }: { exchange: Exchange }) {
  const { id, number, other, kind, is_owner } = exchange;
  const exchanges = () => enter('/exchanges');
  return (
    <Screen onClose={exchanges} footer={<Button label="Go to my exchanges" onPress={exchanges} />}>
      <Heading
        title="We are sorry. You did nothing wrong."
        text={`We recorded that ${other.preferred_name} did not arrive. Nothing was exchanged.`}
      />
      <AppText kind="titleSm" heading>
        What would you like to do?
      </AppText>
      <ExchangeMessage exchange={exchange} />
      <LinkRow
        icon="calendar"
        title="Suggest another day"
        onPress={() => router.push(`/exchanges/place?id=${id}`)}
      />
      <LinkRow
        danger
        icon="close"
        title={kind === 'gift' && is_owner ? 'Choose another student' : 'End this exchange'}
        onPress={() => router.push(`/exchanges/cancel?id=${id}`)}
      />
      <HelpRow title="Please tell us more" subject={`Exchange ${String(number)}`} />
    </Screen>
  );
}
