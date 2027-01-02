import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { ExchangeGate } from '@/components/exchange-gate';
import { ItemSummary } from '@/components/item-sides';
import { OptionCard } from '@/components/option-card';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { sendProblem, type Case, type Exchange, type ProblemReason } from '@/lib/backend';
import { problemReasons } from '@/lib/case-words';
import { mainItem } from '@/lib/exchange-words';
import { goBack } from '@/lib/go-back';
import { newKey } from '@/lib/new-key';
import { useCaseAction, useCases } from '@/lib/queries';
import { optionStyles } from '@/theme/option-styles';

type ProblemScreenProps = { id: string; reason?: string };

/** Figma 17.16. A problem that is open already opens its own page. */
export function ProblemScreen({ id, reason }: ProblemScreenProps) {
  const cases = useCases();
  return (
    <ExchangeGate id={id} title="Get help">
      {(exchange) => (
        <QueryGate query={cases} title="Get help">
          {(all) => <Problem exchange={exchange} cases={all} isUnsafe={reason === 'unsafe'} />}
        </QueryGate>
      )}
    </ExchangeGate>
  );
}

type ProblemProps = { exchange: Exchange; cases: readonly Case[]; isUnsafe: boolean };

function Problem({ exchange, cases, isUnsafe }: ProblemProps) {
  const [key] = useState(newKey);
  const [reason, setReason] = useState<ProblemReason | undefined>(isUnsafe ? 'unsafe' : undefined);
  const [words, setWords] = useState('');
  const send = useCaseAction((chosen: ProblemReason) =>
    sendProblem(key, exchange.id, chosen, words),
  );
  const open = cases.find(
    ({ kind, is_mine, state, exchange_id }) =>
      kind === 'problem' && is_mine && state === 'open' && exchange_id === exchange.id,
  );
  if (open && !send.isPending && !send.data) return <Redirect href={`/cases/${open.id}`} />;

  const item = mainItem(exchange);
  const name = exchange.other.preferred_name;
  const needsWords = reason !== undefined && reason !== 'unsafe' && reason !== 'no_show';
  return (
    <Screen
      title="Get help"
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={send.error} />
          <Button
            label="Send to our team"
            disabled={!reason || (needsWords && words.trim() === '')}
            loading={send.isPending}
            onPress={() =>
              reason &&
              send.mutate(reason, { onSuccess: ({ id }) => router.replace(`/cases/${id}`) })
            }
          />
        </>
      }
    >
      {item && <ItemSummary item={item} />}
      <View accessibilityRole="radiogroup" style={optionStyles.list}>
        <AppText kind="titleSm" heading>
          What happened?
        </AppText>
        {problemReasons(name).map(({ value, title, text, icon }) => (
          <OptionCard
            key={value}
            single
            icon={icon}
            title={title}
            text={text}
            selected={reason === value}
            onPress={() => setReason(value)}
          />
        ))}
      </View>
      {reason === 'unsafe' && (
        <Banner
          tone="warning"
          title="If you are in danger, call 911"
          text={`${name} is not told about this report.`}
        />
      )}
      <TextField
        multiline
        label={needsWords ? 'Please tell us more' : 'Please tell us more (optional)'}
        maxLength={2000}
        value={words}
        onChangeText={setWords}
      />
      {reason && reason !== 'unsafe' && (
        <Banner
          tone="info"
          title={`${name} can read this and answer`}
          text="Our team listens to both of you. You can add photos on the next page."
        />
      )}
    </Screen>
  );
}
