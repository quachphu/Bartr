import { router } from 'expo-router';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ExchangeMessage } from '@/components/exchange-message';
import { Heading } from '@/components/heading';
import { LinkRow } from '@/components/list-row';
import { MyListingRow } from '@/components/my-listing-row';
import { ProblemRow } from '@/components/problem-row';
import { Screen } from '@/components/screen';
import type { Exchange } from '@/lib/backend';
import { enter } from '@/lib/enter';

/** Figma 6.16, 8.13, 11.23, 12.33 and 12.35. */
export function MissedMeetup({ exchange }: { exchange: Exchange }) {
  const { id, other, kind, is_owner } = exchange;
  const exchanges = () => enter('/exchanges');
  return (
    <Screen onClose={exchanges} footer={<Button label="Go to my exchanges" onPress={exchanges} />}>
      <Heading
        title="We are sorry. You did nothing wrong."
        text={`We recorded that ${other.preferred_name} did not arrive. Nothing was exchanged${exchange.payment || exchange.loan ? ', and nobody was charged' : ''}.`}
      />
      <AppText kind="titleSm" heading>
        What would you like to do?
      </AppText>
      <ExchangeMessage exchange={exchange} />
      <LinkRow
        icon="calendar"
        title={exchange.loan ? 'Suggest a new time' : 'Suggest another day'}
        detail={exchange.loan ? 'On the same day. After it, the loan ends' : undefined}
        onPress={() => router.push(`/exchanges/place?id=${id}`)}
      />
      <MyListingRow exchange={exchange} />
      <LinkRow
        danger
        icon="close"
        title={
          kind === 'gift' && is_owner
            ? 'Choose another student'
            : exchange.loan
              ? 'Cancel this loan'
              : 'End this exchange'
        }
        onPress={() => router.push(`/exchanges/cancel?id=${id}`)}
      />
      <ProblemRow title="Please tell us more" exchange={id} />
    </Screen>
  );
}
