import { router } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ChipGroup } from '@/components/chip-group';
import { ExchangeGate } from '@/components/exchange-gate';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { OptionCard } from '@/components/option-card';
import { ProblemBanner } from '@/components/problem-banner';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { cancelExchange, type CancelReason, type Exchange } from '@/lib/backend';
import { rangeWords } from '@/lib/days';
import { goBack } from '@/lib/go-back';
import { useExchangeStep } from '@/lib/queries';

type Reasons = Record<string, CancelReason>;
/** For a swap and for a sale. */
const ownerReasons: Reasons = {
  'I would like to keep my item': 'keep',
  'The item was damaged': 'damaged',
  'I cannot meet': 'cannot_meet',
  'I feel unsafe': 'unsafe',
  Other: 'other',
};
const buyerReasons: Reasons = {
  'I changed my mind': 'not_needed',
  'I cannot meet': 'cannot_meet',
  'I found another item': 'not_needed',
  'I feel unsafe': 'unsafe',
  Other: 'other',
};
const giverReasons: Reasons = {
  'I would like to keep it': 'keep',
  'It is damaged': 'damaged',
  'I cannot meet': 'cannot_meet',
  'I prefer another student': 'other_student',
  'I feel unsafe': 'unsafe',
  Other: 'other',
};
const receiverReasons: Reasons = {
  'I no longer need it': 'not_needed',
  'I cannot meet': 'cannot_meet',
  'I feel unsafe': 'unsafe',
  Other: 'other',
};
const borrowerReasons: Reasons = {
  'My plans changed': 'not_needed',
  'I found another item': 'found_other',
  'I cannot meet': 'cannot_meet',
  'I feel unsafe': 'unsafe',
  Other: 'other',
};
const lenderReasons: Reasons = {
  'I need it myself': 'keep',
  'The item was damaged': 'damaged',
  'I cannot meet': 'cannot_meet',
  'I feel unsafe': 'unsafe',
  Other: 'other',
};
function reasonsOf({ kind, is_owner, payment }: Exchange): Reasons {
  if (kind === 'loan') return is_owner ? lenderReasons : borrowerReasons;
  if (kind === 'gift') return is_owner ? giverReasons : receiverReasons;
  return payment?.is_mine ? buyerReasons : ownerReasons;
}

function useEnd(id: string) {
  const end = useExchangeStep(({ reason, message }: { reason: CancelReason; message: string }) =>
    cancelExchange(id, reason, message.trim()),
  );
  const send = (reason: CancelReason, message: string) =>
    end.mutate({ reason, message }, { onSuccess: () => router.dismissTo(`/exchanges/${id}`) });
  return { end, send };
}

/** Figma 5.28, 6.13, 9.34 and 12.30. */
export function CancelScreen({ id }: { id: string }) {
  return (
    <ExchangeGate open id={id} title="Cancel exchange">
      {(exchange) => <Cancel exchange={exchange} />}
    </ExchangeGate>
  );
}

function Cancel({ exchange }: { exchange: Exchange }) {
  const { id, kind, is_owner, other, gives, payment, loan } = exchange;
  const isGiver = kind === 'gift' && is_owner;
  const reasons = reasonsOf(exchange);
  const days = loan && rangeWords(loan.first_day, loan.last_day);
  const [answer, setAnswer] = useState('');
  const [message, setMessage] = useState('');
  const { end, send } = useEnd(id);
  const reason = reasons[answer];
  const name = other.preferred_name;
  return (
    <Screen
      title={isGiver ? 'Withdraw the gift' : loan ? 'Cancel the loan' : 'Cancel exchange'}
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={end.error} />
          <Button
            look="danger"
            label={
              isGiver ? 'Withdraw the gift' : loan ? 'Cancel the loan' : 'Cancel this exchange'
            }
            disabled={!reason}
            loading={end.isPending}
            onPress={() => reason && send(reason, reason === 'unsafe' ? '' : message)}
          />
          <Button
            look="quiet"
            label={loan ? 'Keep the loan' : 'Keep the exchange'}
            onPress={goBack}
          />
        </>
      }
    >
      <Heading
        title={
          isGiver
            ? 'Would you like to keep your item?'
            : loan
              ? 'Would you like to cancel the loan?'
              : 'Would you like to cancel?'
        }
        text={
          loan
            ? `You can cancel free of charge until the pickup. ${name} will be informed politely.`
            : `That is perfectly fine. ${name} will be informed politely.`
        }
      />
      <ChipGroup
        single
        label="Reason"
        options={Object.keys(reasons)}
        selected={[answer]}
        onChange={([chosen = '']) => setAnswer(chosen)}
        help={`${name} does not see the reason.`}
      />
      {reason !== 'unsafe' && (
        <TextField
          multiline
          label={`Message to ${name} (optional)`}
          maxLength={300}
          value={message}
          onChangeText={setMessage}
        />
      )}
      <Card>
        <AppText kind="bodyStrong">What happens next</AppText>
        <InfoRow
          icon="user"
          title={
            reason === 'unsafe'
              ? 'The other student sees only that it ended'
              : `${name} receives a courteous message`
          }
          text={reason === 'unsafe' ? 'This student can no longer contact you' : undefined}
        />
        {loan && (
          <>
            <InfoRow
              icon="lock"
              title={is_owner ? `${name} pays nothing` : 'You pay nothing'}
              text={
                loan.hold
                  ? 'The bank releases the amounts. This can take a few days.'
                  : 'Nothing was charged before the pickup.'
              }
            />
            <InfoRow
              icon="calendar"
              title={
                is_owner
                  ? `${days ?? ''} stay blocked in your calendar`
                  : `${days ?? ''} become available again`
              }
              text={is_owner ? 'You can open these days in your listing' : undefined}
            />
          </>
        )}
        {payment && !loan && (
          <InfoRow
            icon="lock"
            title={payment.is_mine ? 'You are not charged' : `${name} is not charged`}
            text="The bank releases the amount. This can take a few days."
          />
        )}
        {gives.length > 0 && !loan && (
          <InfoRow
            icon="hanger"
            title="Your item remains yours"
            text="It is paused until you make it visible again"
          />
        )}
        {kind === 'swap' && (
          <InfoRow
            icon="info"
            title="After the code is confirmed, a swap is final"
            text="You then need a new swap to exchange the items back"
          />
        )}
      </Card>
    </Screen>
  );
}

const differences = [
  ['wrong_size', 'Wrong size', 'ruler'],
  ['hidden_damage', 'Damage that was not shown', 'alert'],
  ['a_copy', 'Another brand or a copy', 'tag'],
  ['not_the_item', 'Not the same item', 'exchange'],
] as const;

/** Figma 8.14: the item is different from its listing. */
export function DifferenceScreen({ id }: { id: string }) {
  return (
    <ExchangeGate open id={id} title="Report a difference">
      {(exchange) => <Difference exchange={exchange} />}
    </ExchangeGate>
  );
}

function Difference({ exchange }: { exchange: Exchange }) {
  const [reason, setReason] = useState<CancelReason>();
  const { end, send } = useEnd(exchange.id);
  return (
    <Screen
      title="Report a difference"
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={end.error} />
          <Button
            look="danger"
            label="End the exchange"
            disabled={!reason}
            loading={end.isPending}
            onPress={() => reason && send(reason, '')}
          />
          <Button look="quiet" label="Go back to the check" onPress={goBack} />
        </>
      }
    >
      <Banner
        tone="warning"
        title="Please do not scan the code"
        text="Without a scan, every item remains with its owner."
      />
      <Heading title="What is different?" />
      {differences.map(([value, title, icon]) => (
        <OptionCard
          key={value}
          single
          title={title}
          icon={icon}
          selected={reason === value}
          onPress={() => setReason(value)}
        />
      ))}
      <AppText kind="bodySm" color="textSecondary">
        {`${exchange.other.preferred_name} will read that the item is different from its listing.`}
      </AppText>
    </Screen>
  );
}
