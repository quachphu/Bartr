import { router } from 'expo-router';
import { Linking } from 'react-native';

import { Button } from '@/components/button';
import { LinkRow } from '@/components/list-row';
import { ProblemBanner } from '@/components/problem-banner';
import { Sheet } from '@/components/sheet';
import { cancelExchange, type Exchange, type Plan } from '@/lib/backend';
import { useExchangeStep } from '@/lib/queries';
import { tellFriend } from '@/lib/share-meetup';

type SafetySheetProps = { exchange: Exchange; plan: Plan; visible: boolean; onClose: () => void };

/** Figma 8.16. Leaving is always possible, needs no reason and is never held against anybody. */
export function SafetySheet({ exchange, plan, visible, onClose }: SafetySheetProps) {
  const { id, other, police_phone: police, loan } = exchange;
  // The item is still with the borrower, so the loan goes on. Our team helps with the return.
  const isOut = loan !== null && loan.picked_up_at !== null;
  const leave = useExchangeStep(() => cancelExchange(id, 'unsafe'));
  return (
    <Sheet
      visible={visible}
      title="Your safety comes first"
      text={`You may leave now. It never counts against you.${isOut ? ' Our team then helps with the return of the item.' : ''}`}
      onClose={onClose}
    >
      <LinkRow
        danger
        icon="phone"
        title="Call 911"
        detail="If you are in immediate danger"
        onPress={() => void Linking.openURL('tel:911')}
      />
      {police && (
        <LinkRow
          icon="shield"
          title="Call campus police"
          detail={police}
          onPress={() => void Linking.openURL(`tel:${police.replace(/[^+\d]/g, '')}`)}
        />
      )}
      <LinkRow
        icon="share"
        title="Share my meetup place with a friend"
        onPress={() => void tellFriend(plan, other.preferred_name)}
      />
      <ProblemBanner problem={leave.error} />
      {isOut ? (
        <Button
          look="danger"
          label="Leave and tell our team"
          onPress={() => {
            onClose();
            router.push(`/exchanges/problem?id=${id}&reason=unsafe`);
          }}
        />
      ) : (
        <Button
          look="danger"
          label="Leave and end the exchange"
          loading={leave.isPending}
          onPress={() => leave.mutate()}
        />
      )}
      <Button look="quiet" label="I feel safe" onPress={onClose} />
    </Sheet>
  );
}
