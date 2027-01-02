import { useState } from 'react';
import { View } from 'react-native';

import type { Price } from '@/lib/backend';
import { feeWords, showMoney } from '@/lib/money';
import { useStart } from '@/lib/queries';

import { AppText } from './app-text';
import { Button } from './button';
import { PriceRow } from './price-row';
import { Sheet } from './sheet';

type PriceRowsProps = { price: Price; receiver: string; pays?: string };

/** The three lines of every price, always in this order. */
export function PriceRows({ price, receiver, pays = 'You pay' }: PriceRowsProps) {
  const rule = useStart().data?.prices?.purchase;
  return (
    <View>
      <PriceRow
        label={receiver}
        note="The full price of the item"
        amount={showMoney(price.item_cents)}
      />
      <PriceRow
        label="Service fee"
        note={`${rule ? `${feeWords(rule)}, for` : 'For'} secure payment and support`}
        amount={showMoney(price.fee_cents)}
      />
      <PriceRow total label={pays} amount={showMoney(price.total_cents)} />
    </View>
  );
}

type LoanRowsProps = { price: Price; value: number; lender: string; pays?: string };
/** A loan has one more line: the card hold. It is not a part of the total. */
export function LoanRows({
  price,
  value,
  lender,
  pays = 'Nothing is charged today',
}: LoanRowsProps) {
  return (
    <View>
      <PriceRow
        label="Rental price"
        note={`${lender} receives this`}
        amount={showMoney(price.item_cents)}
      />
      <PriceRow
        label="Service fee"
        note="Payments, photo records and support"
        amount={showMoney(price.fee_cents)}
      />
      <PriceRow
        total
        label="You pay at the pickup"
        note={pays}
        amount={showMoney(price.total_cents)}
      />
      <PriceRow
        hold
        label="Card hold"
        note="The item value. Not a charge"
        amount={showMoney(value)}
      />
    </View>
  );
}

type PriceDetailsProps = {
  price: Price;
  seller: string;
  /** Only to borrow: what the item is worth. */
  value?: number;
};
/** Figma 3.03. */
export function PriceDetails({ price, seller, value }: PriceDetailsProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <View>
        <Button
          small
          underlined
          look="quiet"
          label="Total price. View the details"
          onPress={() => setOpen(true)}
        />
      </View>
      <Sheet visible={open} title="What the price includes" onClose={() => setOpen(false)}>
        {value === undefined ? (
          <PriceRows price={price} receiver={`${seller} receives`} />
        ) : (
          <LoanRows price={price} value={value} lender={seller} />
        )}
        <AppText kind="bodySm" color="textSecondary">
          If the exchange does not take place, you are not charged.
        </AppText>
        <Button look="secondary" label="Close" onPress={() => setOpen(false)} />
      </Sheet>
    </>
  );
}
