import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { CheckboxRow } from '@/components/checkbox-row';
import { ExchangeGate } from '@/components/exchange-gate';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { ItemSummary } from '@/components/item-sides';
import { ProblemBanner } from '@/components/problem-banner';
import { Screen } from '@/components/screen';
import { acceptItem, type Exchange } from '@/lib/backend';
import { goBack } from '@/lib/go-back';
import { sizeNotSure, sizeWords } from '@/lib/item-words';
import { useExchangeStep } from '@/lib/queries';

const smallStart = (words: string) => words.charAt(0).toLowerCase() + words.slice(1);

/** Figma 8.06, 9.16 and 12.15: the last check before the code. */
export function InspectScreen({ id }: { id: string }) {
  return (
    <ExchangeGate open live id={id} title="Check the item">
      {(exchange) => <Inspect exchange={exchange} />}
    </ExchangeGate>
  );
}

function Inspect({ exchange }: { exchange: Exchange }) {
  const { id, kind, is_owner, other, receives, them, payment } = exchange;
  const [checked, setChecked] = useState<readonly string[]>([]);
  const accept = useExchangeStep(() => acceptItem(id));
  const list = [
    ...receives
      .filter(({ size }) => size !== sizeNotSure)
      .map((item) =>
        receives.length > 1
          ? `“${item.title}”: ${smallStart(sizeWords(item))} is right`
          : `The label says ${smallStart(sizeWords(item))}`,
      ),
    'It looks like the photos',
    'Buttons, zippers and seams are fine',
    'It smells clean',
  ];
  return (
    <Screen
      title={kind === 'swap' ? 'Check both items' : 'Check the item'}
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={accept.error} />
          <Button
            label="Accept and complete"
            loading={accept.isPending}
            onPress={() =>
              accept.mutate(undefined, {
                onSuccess: () =>
                  router.replace(
                    is_owner ? `/exchanges/code?id=${id}` : `/exchanges/scan?id=${id}`,
                  ),
              })
            }
          />
          <Button
            look="secondary"
            label={
              kind === 'gift' ? 'I would like to decline the item' : 'The item is not as described'
            }
            onPress={() => router.push(`/exchanges/difference?id=${id}`)}
          />
        </>
      }
    >
      <Heading
        title="Please check before you scan"
        text={`The scan completes the exchange.${payment ? ' Your card is charged only after the scan.' : ''}`}
      />
      {receives.map((item) => (
        <ItemSummary key={item.id} item={item} />
      ))}
      <View>
        {list.map((line) => (
          <CheckboxRow
            key={line}
            label={line}
            checked={checked.includes(line)}
            onChange={(on) =>
              setChecked(on ? [...checked, line] : checked.filter((one) => one !== line))
            }
          />
        ))}
      </View>
      {kind === 'swap' && (
        <InfoRow
          icon={them?.checked_at ? 'checkCircle' : 'clock'}
          title={
            them?.checked_at
              ? `${other.preferred_name} has checked your item`
              : `${other.preferred_name} is checking your item`
          }
        />
      )}
      <AppText kind="bodySm" color="textSecondary">
        This list helps you to remember. You may try the item on over your clothes.
      </AppText>
    </Screen>
  );
}
