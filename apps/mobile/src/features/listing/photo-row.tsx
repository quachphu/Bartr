import { radius, space } from '@bartr/design-tokens';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Photo } from '@/components/photo';
import { ProblemBanner } from '@/components/problem-banner';
import { Sheet } from '@/components/sheet';
import type { PhotoPart } from '@/lib/backend';
import { currentDraft, photoSource, removePhoto, useDraft } from '@/lib/draft-store';
import { maxPhotos, minPhotos, nextPart, type DraftPhoto } from '@/lib/item-draft';
import { pickPhotos } from '@/lib/pick-photos';
import { useAddPhotos } from '@/lib/queries';
import { useTheme } from '@/theme/use-theme';

export const partNames: Record<PhotoPart, string> = {
  front: 'Front',
  back: 'Back',
  label: 'Label',
  damage: 'Damage',
  more: 'Detail',
};

/** The photos of the listing. One press changes or removes a photo, or adds one. */
export function PhotoRow() {
  const theme = useTheme();
  const { photos } = useDraft();
  const [opened, setOpened] = useState<DraftPhoto>();
  const [adds, setAdds] = useState<'any' | 'damage'>();
  const add = useAddPhotos();
  const full = photos.length >= maxPhotos;

  const choose = async () => {
    const wanted = adds;
    setAdds(undefined);
    const uris = await pickPhotos(maxPhotos - photos.length);
    // Each new photo takes the next free name: front, back, then details.
    let known = currentDraft().photos;
    const named = uris.map((uri) => {
      const part = wanted === 'damage' ? 'damage' : nextPart(known);
      known = [...known, { part, file: uri }];
      return { part, uri };
    });
    add.mutate(named);
  };
  const take = () => {
    const part = adds === 'damage' ? 'damage' : nextPart(photos);
    setAdds(undefined);
    router.push(`/new-item/photos?only=${part}`);
  };

  return (
    <View style={styles.group}>
      <AppText kind="label">Photos</AppText>
      <View style={styles.row}>
        {photos.map((photo) => (
          <Pressable
            key={photo.file ?? photo.id}
            accessibilityRole="button"
            accessibilityLabel={`${partNames[photo.part]} photo`}
            accessibilityHint="Change or remove this photo"
            onPress={() => setOpened(photo)}
            style={styles.photo}
          >
            <Photo source={{ uri: photoSource(photo) }} shape={1} />
            <AppText kind="caption" color="textSecondary" style={styles.centered}>
              {partNames[photo.part]}
            </AppText>
          </Pressable>
        ))}
        {!full && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add a photo"
            aria-busy={add.isPending}
            disabled={add.isPending}
            onPress={() => setAdds('any')}
            style={({ pressed }) => [
              styles.add,
              { borderColor: theme.borderStitch },
              pressed && { backgroundColor: theme.bgTertiary },
            ]}
          >
            <Icon name="plus" />
            <AppText kind="caption">{add.isPending ? 'Saving' : 'Add'}</AppText>
          </Pressable>
        )}
      </View>
      {photos.length < minPhotos && (
        <AppText kind="caption" color="textSecondary">
          Please add at least two photos.
        </AppText>
      )}
      <ProblemBanner problem={add.error} />
      {photos.length >= minPhotos && !full && (
        <Button
          small
          look="quiet"
          label="Add a photo of any damage"
          onPress={() => setAdds('damage')}
        />
      )}
      <Sheet visible={adds !== undefined} title="Add a photo" onClose={() => setAdds(undefined)}>
        <Button label="Take a photo" onPress={take} />
        <Button look="secondary" label="Choose from my photos" onPress={() => void choose()} />
      </Sheet>
      <Sheet
        visible={opened !== undefined}
        title={opened ? `${partNames[opened.part]} photo` : 'Photo'}
        onClose={() => setOpened(undefined)}
      >
        {opened && (
          <View style={styles.large}>
            <Photo source={{ uri: photoSource(opened) }} shape={1} alt={partNames[opened.part]} />
          </View>
        )}
        <Button
          look="danger"
          label="Remove this photo"
          onPress={() => {
            if (opened) removePhoto(opened);
            setOpened(undefined);
          }}
        />
        <Button look="secondary" label="Keep this photo" onPress={() => setOpened(undefined)} />
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: space[8] },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[12] },
  photo: { width: 76, gap: space[4] },
  centered: { textAlign: 'center' },
  add: {
    width: 76,
    minHeight: 76,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: radius.sm,
  },
  large: { width: '60%', alignSelf: 'center' },
});
