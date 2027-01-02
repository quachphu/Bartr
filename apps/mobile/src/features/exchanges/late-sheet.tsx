import { router } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ChipGroup } from '@/components/chip-group';
import { ProblemBanner } from '@/components/problem-banner';
import { Sheet } from '@/components/sheet';
import { sayLate, type Exchange } from '@/lib/backend';
import { useExchangeStep } from '@/lib/queries';

const times: Record<string, number> = { '5 minutes': 5, '10 minutes': 10, '15 minutes': 15 };

type LateSheetProps = { exchange: Exchange; visible: boolean; onClose: () => void };

/** Figma 8.04 and 8.24. */
export function LateSheet({ exchange: { id }, visible, onClose }: LateSheetProps) {
  const [time, setTime] = useState('10 minutes');
  const [cannot, setCannot] = useState(false);
  const send = useExchangeStep(() => sayLate(id, times[time] ?? 10));
  const close = () => {
    setCannot(false);
    onClose();
  };
  const open = (place: 'change' | 'cancel') => {
    close();
    router.push(place === 'change' ? `/exchanges/change?id=${id}` : `/exchanges/cancel?id=${id}`);
  };
  if (cannot) {
    return (
      <Sheet
        visible={visible}
        title="Thank you for telling us"
        text="Please suggest a new day, or cancel the exchange. The other student is informed immediately."
        onClose={close}
      >
        <Button label="Suggest another day" onPress={() => open('change')} />
        <Button look="secondary" label="Cancel this exchange" onPress={() => open('cancel')} />
        <Button look="quiet" label="Stay on this page" onPress={close} />
      </Sheet>
    );
  }
  return (
    <Sheet visible={visible} title="How late will you be?" onClose={close}>
      <ChipGroup
        single
        label="Time"
        options={Object.keys(times)}
        selected={[time]}
        onChange={([answer]) => answer && setTime(answer)}
      />
      <AppText kind="bodySm" color="textSecondary">
        The other student is informed immediately. After 15 minutes, they may leave.
      </AppText>
      <ProblemBanner problem={send.error} />
      <Button
        label="Send the message"
        loading={send.isPending}
        onPress={() => send.mutate(undefined, { onSuccess: close })}
      />
      <Button look="quiet" label="I cannot come today" onPress={() => setCannot(true)} />
    </Sheet>
  );
}
