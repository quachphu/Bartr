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
  const { id, other, police_phone: police } = exchange;
  const leave = useExchangeStep(() => cancelExchange(id, 'unsafe'));
  return (
    <Sheet
      visible={visible}
      title="Your safety comes first"
      text="You may leave now. It never counts against you."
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
      <Button
        look="danger"
        label="Leave and end the exchange"
        loading={leave.isPending}
        onPress={() => leave.mutate()}
      />
      <Button look="quiet" label="I feel safe" onPress={onClose} />
    </Sheet>
  );
}
