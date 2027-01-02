import { space } from '@bartr/design-tokens';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { ChipGroup } from '@/components/chip-group';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { EmptyState } from '@/components/empty-state';
import { Heading } from '@/components/heading';
import { ItemSummary } from '@/components/item-sides';
import { MessageRow } from '@/components/message-row';
import { OptionCard } from '@/components/option-card';
import { PersonRow, personWords } from '@/components/person-row';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { answerOffer, requestGift, type Item, type Offer } from '@/lib/backend';
import { finishAt } from '@/lib/enter';
import { goBack } from '@/lib/go-back';
import { listWords, weekDays, weekWords } from '@/lib/item-words';
import { newKey } from '@/lib/new-key';
import { useExchangeAction, useItem, useItemOffers } from '@/lib/queries';

/** Figma 12.02. */
export function RequestGiftScreen({ item }: { item: string }) {
  return (
    <QueryGate query={useItem(item)} title="Request this item">
      {(wanted) => <RequestGift item={wanted} />}
    </QueryGate>
  );
}

function RequestGift({ item }: { item: Item }) {
  const [key] = useState(newKey);
  const [message, setMessage] = useState('');
  const [days, setDays] = useState<readonly string[]>([]);
  const name = item.owner?.preferred_name ?? 'the owner';
  const send = useExchangeAction(() => requestGift(key, item.id, message.trim(), days));
  return (
    <Screen
      title="Request this item"
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={send.error} />
          <Button
            label={`Ask ${name}`}
            loading={send.isPending}
            disabled={days.length === 0}
            onPress={() =>
              send.mutate(undefined, { onSuccess: ({ id }) => finishAt(`/offers/${id}`) })
            }
          />
        </>
      }
    >
      <ItemSummary item={{ ...item, photo: item.photos[0]?.id ?? null }} text="Free" />
      <TextField
        multiline
        label={`Message to ${name} (optional)`}
        placeholder="For example: I would love this for early classes."
        maxLength={500}
        value={message}
        onChangeText={setMessage}
      />
      <ChipGroup
        label={`When could you meet ${name}?`}
        options={weekDays.map(({ short }) => short)}
        selected={weekDays.filter(({ day }) => days.includes(day)).map(({ short }) => short)}
        onChange={(chosen) =>
          setDays(weekDays.filter(({ short }) => chosen.includes(short)).map(({ day }) => day))
        }
        help={item.gift?.meet_days && `${name} can meet on ${weekWords(item.gift.meet_days)}.`}
      />
      <AppText kind="bodySm" color="textSecondary">
        {`${name} chooses who receives it. The order of requests does not matter.`}
      </AppText>
    </Screen>
  );
}

const counts = ['', 'One student', 'Two students', 'Three students', 'Four students'];

/** Figma 12.19 and 12.20: the owner decides who receives a free item. */
export function ChooseStudentScreen({ item }: { item: string }) {
  return (
    <QueryGate query={useItemOffers(item)} title="Requests">
      {(offers) => <ChooseStudent offers={offers} />}
    </QueryGate>
  );
}

function ChooseStudent({ offers }: { offers: readonly Offer[] }) {
  const [chosen, setChosen] = useState('');
  const [asks, setAsks] = useState(false);
  const accept = useExchangeAction((id: string) => answerOffer(id, true));
  const offer = offers.find(({ id }) => id === chosen);
  const [first] = offers;
  if (!first) {
    return (
      <Screen title="Requests" onBack={goBack}>
        <EmptyState
          icon="gift"
          title="No open requests"
          text="You will see here who asks for your item."
          action="Go to my exchanges"
          onAction={() => router.dismissTo('/exchanges')}
        />
      </Screen>
    );
  }
  const name = offer?.other.preferred_name ?? '';
  const others = offers.filter(({ id }) => id !== chosen).map((one) => one.other.preferred_name);
  return (
    <Screen
      title={first.item.title}
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={accept.error} />
          <Button
            label={offer ? `Choose ${name}` : 'Choose a student'}
            disabled={!offer}
            onPress={() => setAsks(true)}
          />
        </>
      }
    >
      <Heading
        title={`${counts[offers.length] ?? `${String(offers.length)} students`} asked`}
        text="You decide. The order of requests does not matter."
      />
      {offers.map(({ id, other, message, meet_days }) => (
        <View key={id} style={styles.student}>
          <OptionCard
            single
            title={other.preferred_name}
            text={personWords(other)}
            icon="user"
            selected={id === chosen}
            onPress={() => setChosen(id)}
          />
          {message !== '' && <AppText>{message}</AppText>}
          <AppText kind="bodySm" color="textSecondary">
            {`Can meet on ${weekWords(meet_days)}`}
          </AppText>
        </View>
      ))}
      {offer && (
        <>
          <AppText kind="label">{`More about ${name}`}</AppText>
          <PersonRow person={offer.other} />
          <MessageRow isOwner item={offer.item.id} other={offer.other} />
        </>
      )}
      <Banner
        tone="info"
        title="Please do not promise it to two students"
        text="After you choose, the item is reserved for one student."
      />
      <ConfirmDialog
        visible={asks}
        title={`Would you like to choose ${name}?`}
        text={
          others.length > 0
            ? `${listWords(others)} will receive a courteous message.`
            : `${name} will be informed, and you plan the meetup together.`
        }
        confirm={`Choose ${name}`}
        cancel="Go back"
        loading={accept.isPending}
        onCancel={() => setAsks(false)}
        onConfirm={() =>
          accept.mutate(chosen, {
            onSuccess: ({ exchange_id: exchange }) => finishAt(`/exchanges/${exchange ?? ''}`),
            onError: () => setAsks(false),
          })
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({ student: { gap: space[8] } });
