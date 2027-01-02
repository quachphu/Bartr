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
import { PriceRows } from '@/components/price-details';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { Timeline } from '@/components/timeline';
import { acceptWithStripe, answerOffer, withdrawOffer, type Offer } from '@/lib/backend';
import { enter, finishAt } from '@/lib/enter';
import { capital, leftWords, momentWords, untilWords } from '@/lib/exchange-words';
import { findPlace } from '@/lib/filters';
import { goBack } from '@/lib/go-back';
import { showMoney } from '@/lib/money';
import { useExchangeAction, useOffer } from '@/lib/queries';

import { OtherDays, ReceivedLoan, SentLoan } from './loan-offer';

/** One offer or request, for the student who sent it and for the one who answers. */
export function OfferScreen({ id }: { id: string }) {
  return (
    <QueryGate query={useOffer(id)} title="Offer">
      {(offer) => <OfferPage offer={offer} />}
    </QueryGate>
  );
}

function OfferPage({ offer }: { offer: Offer }) {
  const { state, is_mine, kind, item, exchange_id, loan } = offer;
  if (exchange_id) return <Redirect href={`/exchanges/${exchange_id}`} />;
  if (state !== 'waiting') return <EndedOffer offer={offer} />;
  if (loan) {
    if (!is_mine) return <ReceivedLoan offer={offer} loan={loan} />;
    return loan.idea ? (
      <OtherDays offer={offer} loan={loan} />
    ) : (
      <SentLoan offer={offer} loan={loan} />
    );
  }
  if (is_mine) return <SentOffer offer={offer} />;
  if (kind === 'gift') return <Redirect href={`/my-items/offers?item=${item.id}`} />;
  return <ReceivedOffer offer={offer} />;
}

const sentWords = {
  sale: {
    word: 'offer',
    title: (name: string) => `Your offer is with ${name}`,
    text: (name: string) => `We will inform you when ${name} answers. You are not charged now.`,
    back: 'Withdraw my offer',
    done: 'Offer sent',
    next: (name: string) => `${name} answers`,
    meet: 'Confirm the payment and meet on campus',
    end: 'Your card is charged after you both confirm one code',
  },
  swap: {
    word: 'offer',
    title: (name: string) => `Your swap offer is with ${name}`,
    text: () => 'Your item remains yours until you both confirm.',
    back: 'Take back the offer',
    done: 'Offer sent',
    next: (name: string) => `${name} answers`,
    meet: 'Meet and swap',
    end: 'You both confirm with one code',
  },
  gift: {
    word: 'request',
    title: (name: string) => `Your request is with ${name}`,
    text: (name: string) => `We will inform you when ${name} has decided.`,
    back: 'Take back my request',
    done: 'You sent a request',
    next: (name: string) => `${name} chooses`,
    meet: 'Meet on campus',
    end: 'You both confirm with one code',
  },
};

/** Figma 5.05, 5.08, 9.04 and 12.03. */
function SentOffer({ offer }: { offer: Offer }) {
  const { kind, item, gives, other, created_at, answer_by, price } = offer;
  const [asks, setAsks] = useState(false);
  const takeBack = useExchangeAction(() => withdrawOffer(offer.id));
  const name = other.preferred_name;
  const words = sentWords[kind === 'loan' ? 'sale' : kind];
  return (
    <Screen
      onClose={() => enter('/exchanges')}
      footer={
        <>
          <ProblemBanner problem={takeBack.error} />
          <Button label="View my exchanges" onPress={() => enter('/exchanges')} />
          <Button look="quiet" label={words.back} onPress={() => setAsks(true)} />
        </>
      }
    >
      <Heading title={words.title(name)} text={words.text(name)} />
      {kind === 'swap' ? (
        <TwoItems
          first={{ items: gives, caption: 'You give' }}
          second={{ items: [item], caption: `From ${name}` }}
        />
      ) : (
        <ItemSummary
          item={item}
          text={price ? `Your offer: ${showMoney(price.total_cents)}` : 'Free'}
        />
      )}
      <Timeline
        steps={[
          {
            title: words.done,
            text: momentWords(created_at),
            state: 'done',
          },
          {
            title: words.next(name),
            text: answer_by ? capital(untilWords(answer_by)) : 'We will inform you',
            state: 'now',
          },
          {
            title: words.meet,
            text: words.end,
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
        title={`Would you like to take back your ${words.word}?`}
        text={`${name} can no longer accept it. You can send a new one later.`}
        confirm="Take it back"
        cancel={price ? 'Keep my offer' : 'Keep it'}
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

/** Figma 6.02, 6.11, 9.19 and 9.21. */
function ReceivedOffer({ offer }: { offer: Offer }) {
  const { item, gives, other, message, answer_by, price } = offer;
  const [asks, setAsks] = useState(false);
  const accept = useExchangeAction(() =>
    price ? acceptWithStripe(offer.id) : answerOffer(offer.id, true),
  );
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
      {price ? (
        <>
          <ItemSummary item={item} text="Your item" />
          <PriceRows price={price} receiver="You receive" pays={`${other.preferred_name} pays`} />
        </>
      ) : (
        <TwoItems
          first={{ items: gives, caption: 'You receive' }}
          second={{ items: [item], caption: 'You give' }}
        />
      )}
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
        {price && ` ${other.preferred_name} then confirms the payment, and you plan the meetup.`}
      </AppText>
      <ConfirmDialog
        visible={asks}
        title="Would you like to decline this offer?"
        text={`${other.preferred_name} will receive a courteous message${price ? ' and is not charged' : ''}. Your listing remains visible.`}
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
        text={offer.price && is_mine ? `${words.text} You were not charged.` : words.text}
        action={isGift ? 'View all free items' : 'Browse items'}
        onAction={() => router.push(findPlace(isGift ? { ways: ['gift'] } : {}))}
      />
      {state !== 'item_gone' && (
        <MessageRow item={offer.item.id} other={other} isOwner={!is_mine} />
      )}
    </Screen>
  );
}
