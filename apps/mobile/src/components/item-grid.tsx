import { space } from '@bartr/design-tokens';
import { router } from 'expo-router';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { photoUrl, type FeedItem } from '@/lib/backend';
import { priceWords, sizeWords } from '@/lib/item-words';

import { AppText } from './app-text';
import { Photo } from './photo';

/** Two columns of items. With very large text there is one, so no word is cut. */
export function ItemGrid({ items }: { items: readonly FeedItem[] }) {
  const { fontScale } = useWindowDimensions();
  return (
    <View style={styles.grid}>
      {items.map((item) => (
        <Pressable
          key={item.id}
          accessibilityRole="button"
          accessibilityLabel={`${item.title}, ${priceWords(item.ways)}, ${sizeWords(item)}`}
          onPress={() => router.push(`/items/${item.id}`)}
          style={({ pressed }) => [
            styles.item,
            fontScale >= 1.5 && styles.wide,
            pressed && styles.pressed,
          ]}
        >
          <Photo source={{ uri: photoUrl(item.photo) }} />
          <View>
            <AppText kind="bodyStrong">{priceWords(item.ways)}</AppText>
            <AppText kind="bodySm" numberOfLines={2}>
              {item.title}
            </AppText>
            <AppText kind="bodySm" color="textSecondary">
              {sizeWords(item)}
            </AppText>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: space[24],
  },
  item: { width: '48%', gap: space[8] },
  wide: { width: '100%' },
  pressed: { opacity: 0.7 },
});
