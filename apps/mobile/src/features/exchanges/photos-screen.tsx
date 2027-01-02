import { space } from '@bartr/design-tokens';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { CheckboxRow } from '@/components/checkbox-row';
import { ExchangeGate } from '@/components/exchange-gate';
import { Heading } from '@/components/heading';
import { Photo } from '@/components/photo';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { confirmPhotos, type Exchange, type ExchangePhoto, type ItemCard } from '@/lib/backend';
import { photographItem } from '@/lib/exchange-photo';
import { goBack } from '@/lib/go-back';
import { useExchangePhotos, useExchangeStep } from '@/lib/queries';

const title = 'Protect both items';

/** Figma 9.32 and 9.33: each student photographs what they receive, and both confirm. */
export function ExchangePhotosScreen({ id }: { id: string }) {
  const photos = useExchangePhotos(id);
  return (
    <ExchangeGate open live id={id} title={title}>
      {(exchange) => (
        <QueryGate query={photos} title={title}>
          {(taken) => <Photos exchange={exchange} photos={taken} />}
        </QueryGate>
      )}
    </ExchangeGate>
  );
}

type PhotosProps = { exchange: Exchange; photos: readonly ExchangePhoto[] };

function Photos({ exchange, photos }: PhotosProps) {
  const { id, me, them, other, gives, receives } = exchange;
  const [isTrue, setTrue] = useState(false);
  const confirm = useExchangeStep(() => confirmPhotos(id));
  const name = other.preferred_name;
  const isBoth = me.photos_ok && them?.photos_ok === true;
  const hasAll = [...gives, ...receives].every((item) =>
    photos.some(({ item_id }) => item_id === item.id),
  );
  const state = (item: ItemCard) =>
    isBoth
      ? 'Confirmed by both'
      : photos.some(({ item_id }) => item_id === item.id)
        ? 'Photo is saved'
        : undefined;
  return (
    <Screen
      title={title}
      onBack={goBack}
      footer={
        isBoth ? (
          <Button
            label="Continue to the final check"
            onPress={() => router.replace(`/exchanges/inspect?id=${id}`)}
          />
        ) : (
          <>
            <ProblemBanner problem={confirm.error} />
            <Button
              label={me.photos_ok ? `Waiting for ${name}` : 'Confirm my photos'}
              disabled={!hasAll || !isTrue || me.photos_ok}
              loading={confirm.isPending}
              onPress={() => confirm.mutate()}
            />
          </>
        )
      }
    >
      <Heading
        title={isBoth ? 'Both of you confirmed' : 'Take photos of both items'}
        text={
          isBoth
            ? 'The photos are now part of the exchange record and cannot be changed.'
            : 'Each of you photographs the item you receive. Both of you confirm that the photos are accurate.'
        }
      />
      {receives.map((item) => (
        <Side
          key={item.id}
          item={item}
          caption="You receive"
          photos={photos.filter(({ item_id }) => item_id === item.id)}
          state={state(item) ?? 'Please take a photo'}
        >
          {!me.photos_ok && !them?.photos_ok && <TakePhoto exchange={id} item={item} />}
        </Side>
      ))}
      {gives.map((item) => (
        <Side
          key={item.id}
          item={item}
          caption="You give"
          photos={photos.filter(({ item_id }) => item_id === item.id)}
          state={state(item) ?? `Waiting for ${name}`}
        />
      ))}
      {!isBoth && (
        <>
          <CheckboxRow
            label="The photos show the items as they are now"
            checked={isTrue || me.photos_ok}
            onChange={setTrue}
          />
          <AppText kind="bodySm" color="textSecondary">
            The time of the photos is saved. Only the two of you can see them. Without photos from
            both students, the code stays locked.
          </AppText>
        </>
      )}
      {isBoth && (
        <Banner
          tone="success"
          title="You are both protected equally"
          text="Please continue to the final check."
        />
      )}
    </Screen>
  );
}

type SideProps = {
  item: ItemCard;
  caption: string;
  photos: readonly ExchangePhoto[];
  state: string;
  children?: React.ReactNode;
};
function Side({ item, caption, photos, state, children }: SideProps) {
  return (
    <Card>
      <View>
        <AppText kind="bodyStrong">{item.title}</AppText>
        <AppText kind="bodySm" color="textSecondary">
          {`${caption}. ${state}.`}
        </AppText>
      </View>
      {photos.length > 0 && (
        <View style={styles.photos}>
          {photos.map(({ id, url }, index) => (
            <Photo
              key={id}
              source={{ uri: url, cacheKey: id }}
              alt={`${item.title}, photo ${String(index + 1)} from today`}
              width={104}
            />
          ))}
        </View>
      )}
      {children}
    </Card>
  );
}

function TakePhoto({ exchange, item }: { exchange: string; item: ItemCard }) {
  const client = useQueryClient();
  const take = useMutation({
    networkMode: 'always',
    mutationFn: () => photographItem(exchange, item.id),
    onSuccess: () => client.invalidateQueries({ queryKey: ['exchanges', 'photos', exchange] }),
  });
  return (
    <>
      {take.data === 'off' && (
        <Banner
          tone="warning"
          title="BARTR has no access to the camera"
          text="Please allow the camera in the settings of your phone."
        />
      )}
      <ProblemBanner problem={take.error} />
      <Button
        small
        look="secondary"
        label={`Take a photo of “${item.title}”`}
        loading={take.isPending}
        onPress={() => take.mutate()}
      />
    </>
  );
}

const styles = StyleSheet.create({
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: space[8] },
});
