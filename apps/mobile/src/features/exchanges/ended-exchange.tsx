import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ExchangeMessage } from '@/components/exchange-message';
import { Heading } from '@/components/heading';
import { HelpRow } from '@/components/help-row';
import { ProblemBanner } from '@/components/problem-banner';
import { Screen } from '@/components/screen';
import { Timeline } from '@/components/timeline';
import { pauseItem, type Exchange } from '@/lib/backend';
import { enter } from '@/lib/enter';
import { useExchangeAction, useMyItems } from '@/lib/queries';

function wordsOf({ kind, other, is_owner, end }: Exchange) {
  const name = other.preferred_name;
  if (end?.kind === 'too_late') {
    return {
      title: 'This exchange has ended',
      text: 'The days for the meetup are over. All items remain with their owners.',
    };
  }
  if (!end?.by_me) {
    return end?.kind === 'cancelled'
      ? {
          title: `${name} had to cancel`,
          text: 'We are sorry about this change. You did nothing wrong.',
        }
      : {
          title: 'This exchange has ended',
          text:
            end?.kind === 'not_as_described'
              ? `${name} told us that the item is different from its listing. All items remain with their owners.`
              : 'The other student ended it. All items remain with their owners.',
        };
  }
  if (end.kind === 'unsafe') {
    return {
      title: 'You have left this exchange',
      text: 'The other student sees only that the exchange ended.',
    };
  }
  if (kind === 'swap') {
    return { title: 'The swap was cancelled', text: 'Both items remain with their owners.' };
  }
  return is_owner
    ? { title: 'Your item stays with you', text: `${name} was informed politely.` }
    : { title: 'Your place is free again', text: `${name} can now choose another student.` };
}

/** Figma 8.17, 8.23, 9.35 and 12.31. */
export function EndedExchange({ exchange }: { exchange: Exchange }) {
  const { number, other, gives, end } = exchange;
  const words = wordsOf(exchange);
  const isUnsafe = end?.by_me === true && end.kind === 'unsafe';
  const exchanges = () => enter('/exchanges');
  const paused = useMyItems().data?.filter(
    ({ id, state }) => state === 'paused' && gives.some((item) => item.id === id),
  );
  const show = useExchangeAction(() =>
    Promise.all((paused ?? []).map(({ id }) => pauseItem(id, false))),
  );
  return (
    <Screen
      onClose={exchanges}
      footer={
        <>
          <ProblemBanner problem={show.error} />
          <Button label="Go to my exchanges" onPress={exchanges} />
          {paused && paused.length > 0 && (
            <Button
              look="secondary"
              label="Make my item visible again"
              loading={show.isPending}
              onPress={() => show.mutate(undefined)}
            />
          )}
          {isUnsafe ? (
            <Button look="quiet" label="Go to Home" onPress={() => enter('/home')} />
          ) : (
            <Button look="quiet" label="Look for another item" onPress={() => enter('/search')} />
          )}
        </>
      }
    >
      <Heading done={end?.by_me && !isUnsafe ? 'check' : 'info'} {...words} />
      {end?.message && !end.by_me && (
        <Card tinted>
          <AppText kind="label">{`Message from ${other.preferred_name}`}</AppText>
          <AppText>{end.message}</AppText>
        </Card>
      )}
      {paused && paused.length > 0 && (
        <AppText kind="bodySm" color="textSecondary">
          Your listing is paused. Other students see it again when you make it visible.
        </AppText>
      )}
      {isUnsafe && (
        <>
          <Timeline
            steps={[
              { title: 'The exchange has ended', text: 'Nothing was exchanged', state: 'done' },
              {
                title: 'This student cannot contact you',
                text: 'Until you allow it in your profile',
                state: 'done',
              },
            ]}
          />
          <HelpRow title="Tell us what happened" subject={`Exchange ${String(number)}`} />
          <AppText kind="bodySm" color="textSecondary">
            Please write to us when you are ready. The support office on campus can also help you
            confidentially.
          </AppText>
        </>
      )}
      {!isUnsafe && <ExchangeMessage exchange={exchange} />}
      {!isUnsafe && <HelpRow subject={`Exchange ${String(number)}`} />}
    </Screen>
  );
}
