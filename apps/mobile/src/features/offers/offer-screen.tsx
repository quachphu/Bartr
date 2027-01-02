import { Redirect, router } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { EmptyState } from '@/components/empty-state';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { ItemSummary, TwoItems } from '@/components/item-sides';
import { LinkRow } from '@/components/list-row';
import { MessageRow } from '@/components/message-row';
import { PersonRow } from '@/components/person-row';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { Timeline } from '@/components/timeline';
import { answerOffer, withdrawOffer, type Offer } from '@/lib/backend';
import { enter, finishAt } from '@/lib/enter';
import { capital, leftWords, momentWords } from '@/lib/exchange-words';
import { findPlace } from '@/lib/filters';
import { goBack } from '@/lib/go-back';
import { useExchangeAction, useOffer } from '@/lib/queries';

/** One offer or request, for the student who sent it and for the one who answers. */
export function OfferScreen({ id }: { id: string }) {
  return (
    <QueryGate query={useOffer(id)} title="Offer">
      {(offer) => <OfferPage offer={offer} />}
    </QueryGate>
  );
}

function OfferPage({ offer }: { offer: Offer }) {
  const { state, is_mine, kind, item, exchange_id } = offer;
  if (exchange_id) return <Redirect href={`/exchanges/${exchange_id}`} />;
  if (state !== 'waiting') return <EndedOffer offer={offer} />;
  if (is_mine) return <SentOffer offer={offer} />;
  if (kind === 'gift') return <Redirect href={`/my-items/offers?item=${item.id}`} />;
  return <ReceivedOffer offer={offer} />;
}

/** Figma 9.04 and 12.03. */
function SentOffer({ offer }: { offer: Offer }) {
  const { kind, item, gives, other, created_at, answer_by } = offer;
  const [asks, setAsks] = useState(false);
  const takeBack = useExchangeAction(() => withdrawOffer(offer.id));
  const name = other.preferred_name;
  const isSwap = kind === 'swap';
  const word = isSwap ? 'offer' : 'request';
  return (
    <Screen
      onClose={() => enter('/exchanges')}
      footer={
        <>
          <ProblemBanner problem={takeBack.error} />
          <Button label="View my exchanges" onPress={() => enter('/exchanges')} />
          <Button
            look="quiet"
            label={isSwap ? 'Take back the offer' : 'Take back my request'}
            onPress={() => setAsks(true)}
          />
        </>
      }
    >
      <Heading
        title={isSwap ? `Your swap offer is with ${name}` : `Your request is with ${name}`}
        text={
          isSwap
            ? 'Your item remains yours until you both confirm.'
            : `We will inform you when ${name} has decided.`
        }
      />
      {isSwap ? (
        <TwoItems
          first={{ items: gives, caption: 'You give' }}
          second={{ items: [item], caption: `From ${name}` }}
        />
      ) : (
        <ItemSummary item={item} text="Free" />
      )}
      <Timeline
        steps={[
          {
            title: isSwap ? 'Offer sent' : 'You sent a request',
            text: momentWords(created_at),
            state: 'done',
          },
          {
            title: isSwap ? `${name} answers` : `${name} chooses`,
            text: answer_by ? `Before ${momentWords(answer_by)}` : 'We will inform you',
            state: 'now',
          },
          {
            title: isSwap ? 'Meet and swap' : 'Meet on campus',
            text: 'You both confirm with one code',
            state: 'next',
          },
        ]}
      />
      <MessageRow item={item.id} other={other} />
      <LinkRow
        icon="hanger"
        title="View the item"
        onPress={() => router.push(`/items/${item.id}`)}
      />
      <ConfirmDialog
        visible={asks}
        title={`Would you like to take back your ${word}?`}
        text={`${name} can no longer accept it. You can send a new one later.`}
        confirm="Take it back"
        cancel="Keep it"
        loading={takeBack.isPending}
        onCancel={() => setAsks(false)}
        onConfirm={() =>
          takeBack.mutate(undefined, {
            onSuccess: () => enter('/exchanges'),
            onError: () => setAsks(false),
          })
        }
      />
    </Screen>
  );
}

/** Figma 9.19 and 9.21. */
function ReceivedOffer({ offer }: { offer: Offer }) {
  const { item, gives, other, message, answer_by } = offer;
  const [asks, setAsks] = useState(false);
  const accept = useExchangeAction(() => answerOffer(offer.id, true));
  const decline = useExchangeAction(() => answerOffer(offer.id, false));
  return (
    <Screen
      title="Offer"
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={accept.error ?? decline.error} />
          <Button
            label="Accept"
            loading={accept.isPending}
            onPress={() =>
              accept.mutate(undefined, {
                onSuccess: ({ exchange_id: id }) => finishAt(`/exchanges/${id ?? ''}`),
              })
            }
          />
          <Button look="secondary" label="Decline" onPress={() => setAsks(true)} />
        </>
      }
    >
      <TwoItems
        first={{ items: gives, caption: 'You receive' }}
        second={{ items: [item], caption: 'You give' }}
      />
      {gives.map(({ id, title }) => (
        <LinkRow
          key={id}
          icon="hanger"
          title={`View “${title}”`}
          onPress={() => router.push(`/items/${id}`)}
        />
      ))}
      <PersonRow person={other} />
      <MessageRow isOwner item={item.id} other={other} />
      {message !== '' && (
        <Card tinted>
          <AppText>{message}</AppText>
        </Card>
      )}
      {answer_by && <InfoRow icon="clock" title={`${leftWords(answer_by)} to answer`} />}
      <AppText kind="bodySm" color="textSecondary">
        If you accept, your item is reserved and other students can no longer ask for it.
      </AppText>
      <ConfirmDialog
        visible={asks}
        title="Would you like to decline this offer?"
        text={`${other.preferred_name} will receive a courteous message. Your listing remains visible.`}
        confirm="Decline"
        cancel="Go back"
        loading={decline.isPending}
        onCancel={() => setAsks(false)}
        onConfirm={() =>
          decline.mutate(undefined, {
            onSuccess: () => enter('/exchanges'),
            onError: () => setAsks(false),
          })
        }
      />
    </Screen>
  );
}

type Ended = Record<
  Exclude<Offer['state'], 'waiting' | 'accepted'>,
  { title: string; text: string }
>;
const endedWords = (name: string): Ended => ({
  declined: {
    title: `${name} declined the offer`,
    text: 'Thank you for asking. There are more items on campus.',
  },
  not_chosen: {
    title: `${name} chose another student`,
    text: 'Thank you for your interest. There are more items on campus.',
  },
  withdrawn: { title: 'This offer was taken back', text: 'Nothing was exchanged.' },
  too_late: {
    title: 'This offer has ended',
    text: 'Offers end after 48 hours without an answer.',
  },
  item_gone: {
    title: 'This item is not available any more',
    text: 'An item of this offer has a new owner, or its listing was changed.',
  },
});

/** Figma 9.26 and 12.28. */
function EndedOffer({ offer }: { offer: Offer }) {
  const { state, kind, is_mine, other } = offer;
  const words = endedWords(other.preferred_name)[state as keyof Ended];
  const isGift = kind === 'gift' && is_mine;
  return (
    <Screen title="Offer" onBack={goBack}>
      <EmptyState
        icon={isGift ? 'gift' : 'clock'}
        title={capital(words.title)}
        text={words.text}
        action={isGift ? 'View all free items' : 'Browse items'}
        onAction={() => router.push(findPlace(isGift ? { ways: ['gift'] } : {}))}
      />
      {state !== 'item_gone' && (
        <MessageRow item={offer.item.id} other={other} isOwner={!is_mine} />
      )}
    </Screen>
  );
}
