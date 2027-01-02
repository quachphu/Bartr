import { useState } from 'react';

import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { InfoRow } from '@/components/info-row';
import { ItemSummary } from '@/components/item-sides';
import { MemberGate } from '@/components/member-gate';
import { PriceRows } from '@/components/price-details';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { codeOf, offerToBuy, type Item, type Price } from '@/lib/backend';
import { finishAt } from '@/lib/enter';
import { goBack } from '@/lib/go-back';
import { showMoney } from '@/lib/money';
import { newKey } from '@/lib/new-key';
import { useExchangeAction, useItem } from '@/lib/queries';

const title = 'Buy';

/** Figma 5.01. Nothing is paid here: the buyer confirms the payment after the seller said yes. */
export function BuyScreen({ item }: { item: string }) {
  return <MemberGate title={title}>{() => <Load id={item} />}</MemberGate>;
}

function Load({ id }: { id: string }) {
  return (
    <QueryGate query={useItem(id)} title={title}>
      {(item) =>
        item.price && !item.is_mine ? (
          <Checkout item={item} price={item.price} />
        ) : (
          <Screen title={title} onBack={goBack}>
            <EmptyState
              icon="tag"
              title="You cannot buy this item"
              text="The owner changed the listing, or it is your own item."
              action="Go back"
              onAction={goBack}
            />
          </Screen>
        )
      }
    </QueryGate>
  );
}

function Checkout({ item, price }: { item: Item; price: Price }) {
  const [key, setKey] = useState(newKey);
  const [message, setMessage] = useState('');
  const name = item.owner?.preferred_name ?? 'The seller';
  const { photos } = item;
  const send = useExchangeAction(() => offerToBuy(key, item.id, price.total_cents, message.trim()));
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={send.error} />
          <Button
            label={`Send my offer for ${showMoney(price.total_cents)}`}
            loading={send.isPending}
            onPress={() =>
              send.mutate(undefined, {
                onSuccess: ({ id }) => finishAt(`/offers/${id}`),
                // Nothing was saved, so an offer with the new price is a new offer.
                onError: (problem) => codeOf(problem) === 'price_changed' && setKey(newKey()),
              })
            }
          />
        </>
      }
    >
      <ItemSummary item={{ ...item, photo: photos[0]?.id ?? null }} text={`From ${name}`} />
      <PriceRows price={price} receiver={`${name} receives`} />
      <Banner
        tone="info"
        title={`You pay only if ${name} accepts`}
        text="Then you confirm the payment, and your bank holds the amount until the meetup."
      />
      <InfoRow
        icon="checkCircle"
        title="Charged only after you both confirm"
        text="If the meetup does not take place, you are not charged."
      />
      <TextField
        multiline
        label={`Message to ${name} (optional)`}
        placeholder="For example: I can meet any afternoon."
        maxLength={500}
        value={message}
        onChangeText={setMessage}
      />
    </Screen>
  );
}
