import { space } from '@bartr/design-tokens';
import { CameraView } from 'expo-camera';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { ChipGroup } from '@/components/chip-group';
import { CodeField, codeLength } from '@/components/code-field';
import { EmptyState } from '@/components/empty-state';
import { ExchangeGate } from '@/components/exchange-gate';
import { Heading } from '@/components/heading';
import { IconButton } from '@/components/icon-button';
import { ProblemBanner } from '@/components/problem-banner';
import { ProblemRow } from '@/components/problem-row';
import { QrCode } from '@/components/qr-code';
import { Screen } from '@/components/screen';
import { codeOf, handOver, sendCodeOfOther, type Exchange } from '@/lib/backend';
import { codeOfPicture, isHeld, pictureOfCode, whenWords } from '@/lib/exchange-words';
import { goBack } from '@/lib/go-back';
import { showMoney } from '@/lib/money';
import { useCode, useExchangeAction } from '@/lib/queries';
import { useCameraAccess } from '@/lib/use-camera';
import { useSecondsUntil } from '@/lib/use-clock';
import { useTheme } from '@/theme/use-theme';

import { nextAtMeetup } from './meetup-day';

const showMine = 'Show my code';
const scanOther = 'Scan a code';

/** One of the two students shows, the other one scans. It does not matter who. */
function ShowOrScan({ id, now }: { id: string; now: typeof showMine | typeof scanOther }) {
  return (
    <ChipGroup
      single
      label="Show or scan"
      options={[showMine, scanOther]}
      selected={[now]}
      onChange={([answer]) => {
        if (answer === showMine && now !== showMine) router.replace(`/exchanges/code?id=${id}`);
        if (answer === scanOther && now !== scanOther) router.replace(`/exchanges/scan?id=${id}`);
      }}
    />
  );
}

/** What the scan changes, before somebody scans. */
function scanWords({ receives, payment, other, loan, is_owner }: Exchange): string {
  const name = other.preferred_name;
  if (loan?.picked_up_at) {
    return `After the scan, the item is back with ${is_owner ? 'you' : name}.`;
  }
  if (loan) return `After the scan, the loan begins. It ends ${whenWords(loan.return_by)}.`;
  const checked = receives.length > 0 ? 'You checked the item. ' : '';
  if (!payment) return `${checked}The scan is final.`;
  const cents = showMoney(payment.item_cents);
  return `${checked}After the scan, ${payment.is_mine ? `your card is charged and ${name} receives` : 'you receive'} ${cents}.`;
}

/** Figma 6.08, 8.21 and 9.28. */
export function ShowCodeScreen({ id }: { id: string }) {
  return (
    <ExchangeGate open live id={id} title="Your code">
      {(exchange) =>
        exchange.loan && !exchange.loan.picked_up_at && !isHeld(exchange) ? (
          <WaitForHold exchange={exchange} />
        ) : (
          <ShowCode exchange={exchange} />
        )
      }
    </ExchangeGate>
  );
}

/** The lender keeps the item until the bank confirmed both amounts. This page then changes by itself. */
function WaitForHold({ exchange }: { exchange: Exchange }) {
  const { other, is_owner } = exchange;
  const name = other.preferred_name;
  return (
    <Screen
      title="Your code"
      onBack={goBack}
      footer={
        <Button
          label={is_owner ? 'Look at the photos' : 'Continue to the card hold'}
          look={is_owner ? 'secondary' : 'primary'}
          onPress={() => router.replace(nextAtMeetup(exchange).place)}
        />
      }
    >
      <Heading
        done="clock"
        title={is_owner ? `${name} confirms the card hold` : 'The card hold comes first'}
        text={
          is_owner
            ? 'Your code appears here after the bank confirmed it. Please keep the item until then.'
            : 'After that, you scan the code together.'
        }
      />
    </Screen>
  );
}

function ShowCode({ exchange }: { exchange: Exchange }) {
  const { id, other, them } = exchange;
  const code = useCode(id);
  const name = other.preferred_name;
  const isReady = exchange.gives.length === 0 || them?.checked_at || exchange.loan?.picked_up_at;
  if (code.error && codeOf(code.error) === 'photos_first') {
    return (
      <Screen title="Your code" onBack={goBack}>
        <EmptyState
          icon="camera"
          title="The photos come first"
          text="They protect both of you if there is a question later."
          action="Take photos together"
          onAction={() => router.replace(`/exchanges/photos?id=${id}`)}
        />
      </Screen>
    );
  }
  if (code.error && codeOf(code.error) === 'check_first') {
    return (
      <Screen title="Your code" onBack={goBack}>
        <EmptyState
          icon="shield"
          title="Please check the item first"
          text="The code opens after you have checked what you receive."
          action="Check the item"
          onAction={() => router.replace(`/exchanges/inspect?id=${id}`)}
        />
      </Screen>
    );
  }
  return (
    <Screen title="Your code" onClose={goBack}>
      <ShowOrScan id={id} now={showMine} />
      <Heading title={`Please let ${name} scan this code`} text={scanWords(exchange)} />
      <ProblemBanner problem={code.error} />
      {code.data && (
        <Code
          exchange={id}
          code={code.data.code}
          until={code.data.until}
          onNew={() => void code.refetch()}
        />
      )}
      {!isReady && (
        <Banner
          tone="warning"
          title={`${name} is still checking the item`}
          text="The code works as soon as the check is finished."
        />
      )}
      <Banner
        tone="info"
        title="This code can be used once"
        text="It changes every minute, so a screenshot does not work."
      />
      <ProblemRow title="Report a problem" exchange={id} />
    </Screen>
  );
}

type CodeProps = { exchange: string; code: string; until: string; onNew: () => void };
function Code({ exchange, code, until, onNew }: CodeProps) {
  const left = useSecondsUntil(new Date(until).getTime());
  if (left === 0) {
    return (
      <EmptyState
        icon="qr"
        title="This code has expired"
        text="Codes change every minute for your protection."
        action="Show a new code"
        onAction={onNew}
      />
    );
  }
  const numbers = `${code.slice(0, 3)} ${code.slice(3)}`;
  return (
    <View style={styles.code}>
      <QrCode text={pictureOfCode(exchange, code)} label="Your code as a picture" />
      <AppText kind="titleMd" style={styles.centered}>
        {`Or enter ${numbers}`}
      </AppText>
      <AppText kind="bodySm" color="textSecondary" style={styles.centered}>
        {`New code in 0:${String(left).padStart(2, '0')}`}
      </AppText>
    </View>
  );
}

const wrongWords = (result: string, name: string) =>
  result === 'old'
    ? { title: 'This code has expired', text: `Ask ${name} to show a new code.` }
    : result === 'other'
      ? {
          title: 'This code belongs to another exchange',
          text: `Ask ${name} to open your exchange and show the code there.`,
        }
      : { title: 'This code is not right', text: `Please try again with the code of ${name}.` };

function useSendCode({ id, payment, loan }: Exchange) {
  const send = useExchangeAction((code: string) =>
    payment || loan ? handOver(id, code) : sendCodeOfOther(id, code),
  );
  const result = send.data?.result;
  // Everything else is for the page of the exchange: it is done, or Stripe is still working, or it refused.
  const wrong = result === 'wrong' || result === 'old' ? result : undefined;
  return { send, wrong, isDone: result !== undefined && !wrong };
}

/** Figma 6.17, 8.07, 8.18, 8.19 and 8.20. */
export function ScanScreen({ id }: { id: string }) {
  return (
    <ExchangeGate open live id={id} title="Scan the code">
      {(exchange) => <Scan exchange={exchange} />}
    </ExchangeGate>
  );
}

function Scan({ exchange }: { exchange: Exchange }) {
  const { id, other } = exchange;
  const theme = useTheme();
  const access = useCameraAccess();
  const [isLight, setLight] = useState(false);
  const [isOther, setOther] = useState(false);
  const { send, wrong, isDone } = useSendCode(exchange);
  const name = other.preferred_name;
  const byHand = () => router.push(`/exchanges/enter-code?id=${id}`);
  const problem = send.error;
  if (problem && codeOf(problem) === 'offline') {
    return (
      <Screen onClose={goBack}>
        <EmptyState
          icon="offline"
          title="Not confirmed yet"
          text="You are offline. The exchange is complete only after you are connected again."
          action="Try again"
          onAction={() => send.reset()}
        />
        <Banner
          tone="warning"
          title="Stay together if you can"
          text="Please move a few steps and try again before you leave."
        />
      </Screen>
    );
  }
  if (access === 'off') {
    return (
      <Screen
        onClose={goBack}
        footer={
          <>
            <Button
              look="secondary"
              label="Show my code"
              onPress={() => router.replace(`/exchanges/code?id=${id}`)}
            />
            <Button look="quiet" label="Enter the code by hand" onPress={byHand} />
          </>
        }
      >
        <EmptyState
          icon="camera"
          title="BARTR has no access to the camera"
          text={`You can allow access in your phone settings, or let ${name} scan your code.`}
          action="Open settings"
          onAction={() => void Linking.openSettings()}
        />
      </Screen>
    );
  }
  const stopped = isOther || wrong !== undefined || problem !== null;
  const isWorking = send.isPending || isDone;
  const again = () => {
    setOther(false);
    send.reset();
  };
  const found = (text: string) => {
    if (stopped || isWorking) return;
    const code = codeOfPicture(text, id);
    if (code === 'other') setOther(true);
    else send.mutate(code);
  };
  return (
    <View style={[styles.fill, { backgroundColor: theme.bgCamera }]}>
      <StatusBar style="light" />
      <SafeAreaView style={styles.fill}>
        <View style={styles.bar}>
          <IconButton on="camera" label="Close" icon="close" onPress={goBack} />
          <AppText
            heading
            kind="bodyStrong"
            color="textOnPhoto"
            maxFontSizeMultiplier={1.6}
            style={[styles.fill, styles.centered]}
          >
            Scan the code
          </AppText>
          <IconButton
            on="camera"
            label={isLight ? 'Turn off the camera light' : 'Turn on the camera light'}
            icon="flash"
            onPress={() => setLight(!isLight)}
          />
        </View>
        <View style={styles.view}>
          {access === 'on' && (
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              enableTorch={isLight}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={stopped || isWorking ? undefined : ({ data }) => found(data)}
            />
          )}
          <View aria-hidden style={[styles.frame, { borderColor: theme.textOnPhoto }]} />
        </View>
        <View style={[styles.below, { backgroundColor: theme.bgPrimary }]}>
          {stopped ? (
            <>
              {problem ? (
                <ProblemBanner problem={problem} />
              ) : (
                <Banner tone="error" {...wrongWords(isOther ? 'other' : (wrong ?? ''), name)} />
              )}
              <Button label="Scan again" onPress={again} />
            </>
          ) : (
            <View accessible accessibilityLiveRegion="polite">
              <AppText kind="titleMd" style={styles.centered}>
                {isWorking ? 'Code found' : `Please place the code of ${name} inside the frame`}
              </AppText>
              <AppText color="textSecondary" style={styles.centered}>
                {scanWords(exchange)}
              </AppText>
            </View>
          )}
          <Button
            look="secondary"
            label="Show my code"
            onPress={() => router.replace(`/exchanges/code?id=${id}`)}
          />
          <Button look="secondary" label="Enter the code by hand" onPress={byHand} />
        </View>
      </SafeAreaView>
    </View>
  );
}

/** Figma 6.18 and 8.25. */
export function EnterCodeScreen({ id }: { id: string }) {
  return (
    <ExchangeGate open live id={id} title="Enter the code">
      {(exchange) => <EnterCode exchange={exchange} />}
    </ExchangeGate>
  );
}

function EnterCode({ exchange }: { exchange: Exchange }) {
  const { other } = exchange;
  const [code, setCode] = useState('');
  const { send, wrong, isDone } = useSendCode(exchange);
  const name = other.preferred_name;
  return (
    <Screen
      title="Enter the code"
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={send.error} />
          <Button
            label="Confirm the code"
            disabled={code.length < codeLength}
            loading={send.isPending || isDone}
            onPress={() => send.mutate(code)}
          />
          <Button look="quiet" label="Scan instead" onPress={goBack} />
        </>
      }
    >
      <Heading
        title={`Please enter the code of ${name}`}
        text={`The six numbers are below the QR code on the phone of ${name}.`}
      />
      <CodeField
        value={code}
        wrong={wrong !== undefined}
        onChange={(typed) => {
          send.reset();
          setCode(typed);
        }}
      />
      {wrong && <Banner tone="error" {...wrongWords(wrong, name)} />}
      <AppText kind="bodySm" color="textSecondary">
        Please ask for the numbers in person. BARTR never asks for them in a message.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  centered: { textAlign: 'center' },
  code: { gap: space[8] },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space[8] },
  view: { flex: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  frame: { width: 240, height: 240, borderWidth: 2, borderStyle: 'dashed' },
  below: { padding: space[20], gap: space[12] },
});
