import { space } from '@bartr/design-tokens';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { CheckboxRow } from '@/components/checkbox-row';
import { Heading } from '@/components/heading';
import { InfoRow } from '@/components/info-row';
import { LinkRow } from '@/components/list-row';
import { Photo } from '@/components/photo';
import { ProblemBanner } from '@/components/problem-banner';
import { Screen } from '@/components/screen';
import { acceptItem, confirmPhotos, type Exchange, type ExchangePhoto } from '@/lib/backend';
import { mainItem, momentWords } from '@/lib/exchange-words';
import { goBack } from '@/lib/go-back';
import { useExchangePhotos, useExchangeStep } from '@/lib/queries';

import type { LoanProps } from './loan-parts';
import { TakePhoto } from './take-photo';

type Photos = { photos: readonly ExchangePhoto[] };

/** The photos of one moment, with the time when the last one was taken. */
export function LoanPhotoSet({ title, photos }: Photos & { title: string }) {
  const last = photos.at(-1);
  return (
    <Card>
      <View>
        <AppText kind="bodyStrong">{title}</AppText>
        <AppText kind="bodySm" color="textSecondary">
          {last ? momentWords(last.taken_at) : 'No photo yet'}
        </AppText>
      </View>
      {last && (
        <View style={styles.photos}>
          {photos.map(({ id, url, is_mine }, index) => (
            <Photo
              key={id}
              source={{ uri: url, cacheKey: id }}
              alt={`${title}, photo ${String(index + 1)}, ${is_mine ? 'from you' : 'from the other student'}`}
              width={104}
            />
          ))}
        </View>
      )}
    </Card>
  );
}

/** Opens the photos of the pickup and of the return. */
export const LoanPhotosLink = ({ exchange }: { exchange: Exchange }) => (
  <LinkRow
    icon="camera"
    title="Photos from the pickup"
    onPress={() => router.push(`/exchanges/record?id=${exchange.id}`)}
  />
);

/** What both students photographed: at the pickup, and at the return. */
export function BeforeAndNow({ exchange }: { exchange: Exchange }) {
  const photos = useExchangePhotos(exchange.id);
  const taken = photos.data ?? [];
  return (
    <>
      <ProblemBanner problem={photos.error} />
      <LoanPhotoSet title="Before" photos={taken.filter(({ at_return }) => !at_return)} />
      <LoanPhotoSet title="Now" photos={taken.filter(({ at_return }) => at_return)} />
    </>
  );
}

/** Figma 10.18, 11.09 (pickup) and 10.23 (return). */
export function LoanPhotos({ photos, ...props }: LoanProps & Photos) {
  return props.loan.picked_up_at ? (
    <ReturnPhotos {...props} photos={photos} />
  ) : (
    <PickupPhotos {...props} photos={photos} />
  );
}

function PickupPhotos({ exchange, photos }: LoanProps & Photos) {
  const { id, is_owner: isLender, me, them, other } = exchange;
  const [looked, setLooked] = useState(false);
  const name = other.preferred_name;
  const item = mainItem(exchange);
  const isBoth = me.photos_ok && them?.photos_ok === true;
  const confirm = useExchangeStep(() => confirmPhotos(id));
  // The borrower already looked at the item together with the lender, so there is no second list to check.
  const accept = useExchangeStep(() => acceptItem(id));
  const pay = () => router.replace(`/exchanges/pay?id=${id}`);
  return (
    <Screen
      title="Pickup"
      onBack={goBack}
      footer={
        <>
          <ProblemBanner problem={confirm.error ?? accept.error} />
          {!me.photos_ok ? (
            <Button
              label="Confirm the photos"
              disabled={photos.length === 0 || !looked}
              loading={confirm.isPending}
              onPress={() => confirm.mutate()}
            />
          ) : !isBoth ? (
            <Button disabled label={`Waiting for ${name}`} onPress={() => undefined} />
          ) : isLender ? (
            <Button
              label={`Show my code to ${name}`}
              onPress={() => router.replace(`/exchanges/code?id=${id}`)}
            />
          ) : (
            <Button
              label="Continue to the card hold"
              loading={accept.isPending}
              onPress={() => (me.checked_at ? pay() : accept.mutate(undefined, { onSuccess: pay }))}
            />
          )}
          {!isLender && (
            <Button
              look="quiet"
              label="The item is not as described"
              onPress={() => router.push(`/exchanges/difference?id=${id}`)}
            />
          )}
        </>
      }
    >
      <Heading
        title={isBoth ? 'Both of you confirmed' : 'Take photos together'}
        text="Both of you see the same photos. They cannot be changed later."
      />
      <LoanPhotoSet title="Condition today" photos={photos} />
      {item && !me.photos_ok && !them?.photos_ok && (
        <>
          <TakePhoto exchange={id} item={item} />
          <AppText kind="bodySm" color="textSecondary">
            Please photograph the front, the back and any mark. Each of you can add up to 6 photos.
          </AppText>
        </>
      )}
      {!me.photos_ok && them?.photos_ok && (
        <Banner
          tone="info"
          title={`${name} confirmed the photos`}
          text="Please look at the photos and at the item, and confirm too."
        />
      )}
      {!me.photos_ok && (
        <CheckboxRow label="We both looked at the item" checked={looked} onChange={setLooked} />
      )}
      {isBoth && isLender && (
        <InfoRow
          icon="lock"
          title="Please keep the item until the code is confirmed"
          text={`${name} confirms the payment and the card hold now.`}
        />
      )}
    </Screen>
  );
}

function ReturnPhotos({ exchange, photos }: LoanProps & Photos) {
  const { id, is_owner: isLender, other } = exchange;
  const name = other.preferred_name;
  const item = mainItem(exchange);
  const before = photos.filter(({ at_return }) => !at_return);
  const now = photos.filter(({ at_return }) => at_return);
  return (
    <Screen
      title="Return"
      onBack={goBack}
      footer={
        <>
          {now.length === 0 && (
            <AppText kind="bodySm" color="textSecondary" accessibilityLiveRegion="polite">
              Please take one photo to continue.
            </AppText>
          )}
          {isLender ? (
            <Button
              label="Scan the code"
              disabled={now.length === 0}
              onPress={() => router.replace(`/exchanges/scan?id=${id}`)}
            />
          ) : (
            <>
              <Button
                label={`Show my code to ${name}`}
                disabled={now.length === 0}
                onPress={() => router.replace(`/exchanges/code?id=${id}`)}
              />
              <Button
                look="secondary"
                label="Report damage"
                onPress={() => router.push(`/exchanges/loss?id=${id}`)}
              />
            </>
          )}
        </>
      }
    >
      <Heading
        title="Please photograph the item as it is now"
        text={`${name} sees the same photos.`}
      />
      <LoanPhotoSet title="Before" photos={before} />
      <LoanPhotoSet title="Now" photos={now} />
      {item && <TakePhoto exchange={id} item={item} />}
      <InfoRow
        icon="refresh"
        title={isLender ? `The card hold of ${name}` : 'Your card hold'}
        text={`Ends when ${isLender ? 'you accept' : `${name} accepts`} the return, or after 48 hours`}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: space[8] },
});
