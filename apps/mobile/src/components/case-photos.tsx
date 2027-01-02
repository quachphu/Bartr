import { space } from '@bartr/design-tokens';
import { StyleSheet, View } from 'react-native';

import { useCaseAction, useCasePhotos } from '@/lib/queries';
import { addCasePhoto } from '@/lib/private-photo';

import { AppText } from './app-text';
import { Button } from './button';
import { Photo } from './photo';
import { ProblemBanner } from './problem-banner';

/** Photos and screenshots that our team needs. They are private. */
export function CasePhotos({ id, canAdd }: { id: string; canAdd: boolean }) {
  const photos = useCasePhotos(id);
  const add = useCaseAction(() => addCasePhoto(id));
  const taken = photos.data ?? [];
  const mine = taken.filter(({ is_mine }) => is_mine).length;
  if (taken.length === 0 && !canAdd) return null;
  return (
    <View style={styles.photos}>
      <AppText kind="label">Photos or screenshots</AppText>
      {taken.length > 0 && (
        <View style={styles.list}>
          {taken.map(({ id: photo, url, is_mine }, index) => (
            <Photo
              key={photo}
              source={{ uri: url, cacheKey: photo }}
              alt={`Photo ${String(index + 1)}, ${is_mine ? 'from you' : 'from the other student'}`}
              width={104}
            />
          ))}
        </View>
      )}
      <ProblemBanner problem={add.error ?? photos.error} />
      {canAdd && mine < 6 && (
        <Button
          small
          look="secondary"
          label="Add a photo"
          loading={add.isPending}
          onPress={() => add.mutate(undefined)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  photos: { gap: space[12], alignItems: 'flex-start' },
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: space[8] },
});
