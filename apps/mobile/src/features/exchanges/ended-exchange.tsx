import { router } from 'expo-router';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ExchangeMessage } from '@/components/exchange-message';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { ProblemBanner } from '@/components/problem-banner';
import { ProblemRow } from '@/components/problem-row';
import { Screen } from '@/components/screen';
import { Timeline } from '@/components/timeline';
import { pauseItem, type Exchange } from '@/lib/backend';
import { enter } from '@/lib/enter';
import { useExchangeAction, useMyItems } from '@/lib/queries';

function wordsOf({ kind, other, is_owner, end, payment, loan }: Exchange) {
  const name = other.preferred_name;
  if (loan && end?.kind === 'too_late') {
    return {
      title: 'This loan has ended',
      text: `Nobody picked the item up on the first day. ${is_owner ? `${name} was` : 'You were'} not charged.`,
    };
  }
  if (loan && end?.by_me && end.kind !== 'unsafe') {
    return { title: 'The loan was cancelled', text: `${name} was informed politely.` };
  }
  if (end?.kind === 'not_paid') {
    return {
      title: 'This exchange has ended',
      text: `The payment was not confirmed in time. ${payment?.is_mine ? 'You can send a new offer while the item is available.' : 'Your item is visible to other students again.'}`,
    };
  }
  if (end?.kind === 'seller_paused') {
    return {
      title: 'This exchange has ended',
      text: payment?.is_mine
        ? `${name} cannot receive payments at the moment. You did nothing wrong.`
        : 'Stripe cannot pay you at the moment. Please open your earnings setup to see why.',
    };
  }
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
  if (kind === 'sale') {
    return { title: 'The exchange was cancelled', text: `${name} was informed politely.` };
  }
  if (kind === 'swap') {
    return { title: 'The swap was cancelled', text: 'Both items remain with their owners.' };
  }
  return is_owner
    ? { title: 'Your item stays with you', text: `${name} was informed politely.` }
    : { title: 'Your place is free again', text: `${name} can now choose another student.` };
}

/** Figma 5.29, 6.14, 8.17, 8.23, 9.35 and 12.31. */
export function EndedExchange({ exchange }: { exchange: Exchange }) {
  const { id, other, gives, end, payment, loan, is_owner } = exchange;
  const [lent] = gives;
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
          {loan && is_owner && lent && (
            <Button
              look="secondary"
              label="Manage my listing"
              onPress={() => router.push(`/my-items/${lent.id}`)}
            />
          )}
          {isUnsafe ? (
            <Button look="quiet" label="Go to Home" onPress={() => enter('/home')} />
          ) : loan && is_owner ? null : (
            <Button look="quiet" label="Look for another item" onPress={() => enter('/search')} />
          )}
        </>
      }
    >
      <Heading done={end?.by_me && !isUnsafe ? 'check' : 'info'} {...words} />
      {loan && (
        <InfoRow
          icon="lock"
          title={is_owner ? `${other.preferred_name} pays nothing` : 'You pay nothing'}
          text={
            loan.hold
              ? 'The bank releases every amount. This can take a few days.'
              : 'Nothing was charged before the pickup.'
          }
        />
      )}
      {payment && !loan && (
        <InfoRow
          icon="lock"
          title={
            payment.is_mine ? 'You were not charged' : `${other.preferred_name} was not charged`
          }
          text={
            payment.is_mine
              ? 'If your bank held the amount, it becomes free again. This can take a few days.'
              : 'There is nothing to pay back.'
          }
        />
      )}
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
          <ProblemRow isUnsafe title="Tell us what happened" exchange={id} />
          <AppText kind="bodySm" color="textSecondary">
            Please tell us when you are ready. The support office on campus can also help you
            confidentially.
          </AppText>
        </>
      )}
      {!isUnsafe && <ExchangeMessage exchange={exchange} />}
      {!isUnsafe && <ProblemRow exchange={id} />}
    </Screen>
  );
}
