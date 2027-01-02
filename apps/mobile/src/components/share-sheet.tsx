import { space } from '@bartr/design-tokens';
import { StyleSheet, View } from 'react-native';

import { photoUrl, type Item } from '@/lib/backend';
import { priceWords, sizeWords } from '@/lib/item-words';

import { AppText } from './app-text';
import { Photo } from './photo';
import { ShareRows } from './share-rows';
import { Sheet } from './sheet';

type ShareSheetProps = { item: Item; visible: boolean; onClose: () => void };

/** Figma 4.17, and 3.05 with the same rows. */
export function ShareSheet({ item, visible, onClose }: ShareSheetProps) {
  const [photo] = item.photos;
  return (
    <Sheet visible={visible} title="Share your listing" onClose={onClose}>
      <View style={styles.item}>
        {photo && <Photo source={{ uri: photoUrl(photo.id) }} width={64} />}
        <View style={styles.words}>
          <AppText kind="bodyStrong">{item.title}</AppText>
          <AppText color="textSecondary">{`${sizeWords(item)}, ${priceWords(item)}`}</AppText>
        </View>
      </View>
      <View>
        <ShareRows id={item.id} title={item.title} />
      </View>
      <AppText kind="bodySm" color="textSecondary">
        The link shows the item, the size and the price. It never shows your name, your school email
        or a meetup place.
      </AppText>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: space[12] },
  words: { flex: 1, gap: space[4] },
});
