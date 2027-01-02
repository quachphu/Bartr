import { router } from 'expo-router';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { ChipGroup } from '@/components/chip-group';
import { Heading } from '@/components/heading';
import { LinkCard } from '@/components/link-card';
import { SwitchRow } from '@/components/list-row';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { StepProgress } from '@/components/step-progress';
import { TextField } from '@/components/text-field';
import type { Gift, Swap, Way } from '@/lib/backend';
import { changeDraft, useDraft } from '@/lib/draft-store';
import { goBack } from '@/lib/go-back';
import { missingWay } from '@/lib/item-draft';
import { useCampusPlaces, useCanBorrow, useCanBuy, useItemChoices } from '@/lib/queries';

import { FormScreen } from './form-screen';

const forms = {
  sell: '/new-item/sell',
  swap: '/new-item/swap',
  borrow: '/new-item/lend',
  gift: '/new-item/gift',
} as const;

/** Figma 4.07. Selling and lending are there while their switches are on. */
export function WayScreen() {
  const { itemId } = useDraft();
  const canSell = useCanBuy();
  const canLend = useCanBorrow();
  const open = (way: Way) => {
    changeDraft({ way });
    router.push(forms[way]);
  };
  return (
    <Screen title={itemId ? 'Edit listing' : 'New listing'} onBack={goBack}>
      {!itemId && <StepProgress step={3} of={4} />}
      <Heading
        title="How would you like to offer this item?"
        text="Each way has its own short form. You can change this later."
      />
      {canSell && (
        <LinkCard
          icon="tag"
          title="Sell"
          text="You receive your full price. One short setup"
          onPress={() => open('sell')}
        />
      )}
      <LinkCard
        icon="swap"
        title="Swap"
        text="You receive another item for it"
        onPress={() => open('swap')}
      />
      {canLend && (
        <LinkCard
          icon="borrow"
          title="Lend"
          text="You keep it and set the price. One short setup"
          onPress={() => open('borrow')}
        />
      )}
      <LinkCard
        icon="gift"
        title="Give away"
        text="Free, and you choose the student"
        onPress={() => open('gift')}
      />
    </Screen>
  );
}

const openPreview = () => router.push('/new-item/preview');

/** "Anything" says everything, so it stands alone. */
const withAny = (answers: string[], any: string) =>
  answers.at(-1) === any ? [any] : answers.filter((answer) => answer !== any);

/** Figma 4.29 and 14.40. */
export function SwapScreen() {
  const draft = useDraft();
  const { swap } = draft;
  const set = (change: Partial<Swap>) => changeDraft({ way: 'swap', swap: { ...swap, ...change } });
  return (
    <QueryGate query={useItemChoices()} title="Swap">
      {({ swap_kinds: kinds, swap_sizes: sizes }) => (
        <FormScreen
          title="Swap"
          missing={missingWay({ ...draft, way: 'swap' })}
          next="View preview"
          onNext={openPreview}
        >
          <Heading
            title="What would you like in exchange?"
            text="You see every offer first, and you decide."
          />
          <ChipGroup
            label="Kinds of items"
            options={kinds}
            selected={swap.kinds}
            onChange={(answers) => set({ kinds: withAny(answers, 'Anything') })}
          />
          <ChipGroup
            label="Sizes that fit you"
            options={sizes}
            selected={swap.sizes}
            onChange={(answers) => set({ sizes: withAny(answers, 'Any size') })}
          />
          <TextField
            multiline
            label="Your wish, optional"
            placeholder="For example: a warm coat for winter"
            maxLength={200}
            value={swap.wish}
            onChangeText={(wish) => set({ wish })}
          />
        </FormScreen>
      )}
    </QueryGate>
  );
}

const periods = [1, 3, 7];
const periodWords = (days: number) => (days === 1 ? '1 day' : `${String(days)} days`);
const week = [
  ['mon', 'Mon'],
  ['tue', 'Tue'],
  ['wed', 'Wed'],
  ['thu', 'Thu'],
  ['fri', 'Fri'],
] as const;

/** Figma 4.31. It has no price and no return date. */
export function GiftScreen() {
  const draft = useDraft();
  const { gift } = draft;
  const places = useCampusPlaces();
  const set = (change: Partial<Gift>) => changeDraft({ way: 'gift', gift: { ...gift, ...change } });
  return (
    <QueryGate query={places} title="Give away">
      {(spots) => (
        <FormScreen
          title="Give away"
          missing={missingWay({ ...draft, way: 'gift' })}
          next="View preview"
          onNext={openPreview}
        >
          <Heading title="Give this item away" text="Another student receives it free of charge." />
          <Banner
            tone="success"
            title="No price, no fee, no return date"
            text="You choose the student. The order of requests does not matter."
          />
          <ChipGroup
            single
            label="How long may students ask for it?"
            options={periods.map(periodWords)}
            selected={[periodWords(gift.days)]}
            onChange={([answer]) =>
              set({ days: periods.find((days) => periodWords(days) === answer) ?? gift.days })
            }
          />
          <ChipGroup
            label="When could you meet?"
            options={week.map(([, name]) => name)}
            selected={week.filter(([day]) => gift.meet_days.includes(day)).map(([, name]) => name)}
            onChange={(names) =>
              set({
                meet_days: week.filter(([, name]) => names.includes(name)).map(([day]) => day),
              })
            }
          />
          <View>
            <AppText kind="label">Where could you meet?</AppText>
            {spots.map(({ id, name, note }) => (
              <SwitchRow
                key={id}
                icon="pin"
                title={name}
                detail={note}
                on={gift.places.includes(id)}
                onChange={(on) =>
                  set({
                    places: on ? [...gift.places, id] : gift.places.filter((other) => other !== id),
                  })
                }
              />
            ))}
          </View>
          <TextField
            multiline
            label="A few words, optional"
            maxLength={200}
            value={gift.note}
            onChangeText={(note) => set({ note })}
          />
        </FormScreen>
      )}
    </QueryGate>
  );
}
