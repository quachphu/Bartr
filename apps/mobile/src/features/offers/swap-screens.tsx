import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Heading } from '@/components/heading';
import { TwoItems } from '@/components/item-sides';
import { LinkRow } from '@/components/list-row';
import { OptionCard } from '@/components/option-card';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { offerSwap, photoUrl, type Item, type ItemCard, type MyItem } from '@/lib/backend';
import { finishAt } from '@/lib/enter';
import { goBack } from '@/lib/go-back';
import { sizeWords, wayWords } from '@/lib/item-words';
import { newKey } from '@/lib/new-key';
import { useExchangeAction, useItem, useMyItems } from '@/lib/queries';

const most = 5;

/** Figma 9.02 and 9.25: which of my own items I offer. */
export function ChooseSwapScreen({ item }: { item: string }) {
  return (
    <QueryGate query={useMyItems()} title="Swap">
      {(mine) => <ChooseItems item={item} mine={mine.filter(({ state }) => state === 'active')} />}
    </QueryGate>
  );
}

function ChooseItems({ item, mine }: { item: string; mine: readonly MyItem[] }) {
  const [chosen, setChosen] = useState<readonly string[]>([]);
  if (mine.length === 0) {
    return (
      <Screen title="Swap" onBack={goBack}>
        <EmptyState
          icon="swap"
          title="Please add an item to swap"
          text="You can create a listing first. Then open this item again to offer it."
          action="List an item"
          onAction={() => router.push('/list')}
        />
      </Screen>
    );
  }
  const toggle = (id: string) =>
    setChosen(chosen.includes(id) ? chosen.filter((other) => other !== id) : [...chosen, id]);
  return (
    <Screen
      title="Your items"
      onBack={goBack}
      footer={
        <Button
          label={
            chosen.length > 1 ? `Offer these ${String(chosen.length)} items` : 'Offer this item'
          }
          disabled={chosen.length === 0 || chosen.length > most}
          onPress={() => router.push(`/offers/review?item=${item}&give=${chosen.join(',')}`)}
        />
      }
    >
      <Heading
        title="Which item would you like to offer?"
        text={`Choose one or more items, up to ${String(most)}.`}
      />
      {mine.map((one) => (
        <OptionCard
          key={one.id}
          title={one.title}
          text={`${sizeWords(one)}. ${wayWords(one.ways)}.`}
          photo={photoUrl(one.photo)}
          selected={chosen.includes(one.id)}
          onPress={() => toggle(one.id)}
        />
      ))}
      <LinkRow
        icon="plus"
        title="List a new item for this swap"
        onPress={() => router.push('/list')}
      />
    </Screen>
  );
}

const cardOf = ({ photos, ...item }: Item): ItemCard => ({ ...item, photo: photos[0]?.id ?? null });

/** Figma 9.01 and 9.03, without cash: both items and a message. */
export function ReviewSwapScreen({ item, give }: { item: string; give: readonly string[] }) {
  const mine = useMyItems();
  return (
    <QueryGate query={useItem(item)} title="Swap">
      {(wanted) => (
        <QueryGate query={mine} title="Swap">
          {(all) => <ReviewSwap wanted={wanted} give={all.filter(({ id }) => give.includes(id))} />}
        </QueryGate>
      )}
    </QueryGate>
  );
}

function ReviewSwap({ wanted, give }: { wanted: Item; give: readonly MyItem[] }) {
  const [key] = useState(newKey);
  const [message, setMessage] = useState('');
  const name = wanted.owner?.preferred_name ?? 'the owner';
  const send = useExchangeAction(() =>
    offerSwap(
      key,
      wanted.id,
      give.map(({ id }) => id),
      message.trim(),
    ),
  );
  return (
    <Screen
      title="Please review your swap"
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={send.error} />
          <Button
            label="Send swap offer"
            loading={send.isPending}
            disabled={give.length === 0}
            onPress={() =>
              send.mutate(undefined, { onSuccess: ({ id }) => finishAt(`/offers/${id}`) })
            }
          />
        </>
      }
    >
      <TwoItems
        first={{ items: give, caption: 'You give' }}
        second={{ items: [cardOf(wanted)], caption: 'You receive' }}
      />
      <View>
        <Button small look="secondary" label="Choose another item" onPress={goBack} />
      </View>
      <TextField
        multiline
        label={`Message to ${name} (optional)`}
        placeholder="For example: my blazer is like new. Would you like to swap?"
        maxLength={500}
        value={message}
        onChangeText={setMessage}
      />
      <AppText kind="bodySm" color="textSecondary">
        {`${name} has 48 hours to answer. A swap without cash is free.`}
      </AppText>
    </Screen>
  );
}
