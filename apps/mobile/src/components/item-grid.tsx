import { space } from '@bartr/design-tokens';
import { router } from 'expo-router';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { photoUrl, type FeedItem } from '@/lib/backend';
import { priceWords, sizeWords } from '@/lib/item-words';
import { useMe } from '@/lib/queries';

import { AppText } from './app-text';
import { Photo } from './photo';
import { SaveButton } from './save-button';

type ItemGridProps = { items: readonly (FeedItem & { readonly is_gone?: boolean })[] };

/** Two columns of items. With very large text there is one, so no word is cut. */
export function ItemGrid({ items }: ItemGridProps) {
  const { fontScale } = useWindowDimensions();
  const canSave = useMe().data?.state === 'active';
  return (
    <View style={styles.grid}>
      {items.map((item) => (
        <View key={item.id} style={[styles.item, fontScale >= 1.5 && styles.wide]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={[
              item.title,
              ...(item.is_gone ? ['No longer available'] : []),
              priceWords(item.ways),
              sizeWords(item),
            ].join(', ')}
            onPress={() => router.push(`/items/${item.id}`)}
            style={({ pressed }) => [styles.card, pressed && styles.pressed]}
          >
            <View style={item.is_gone && styles.gone}>
              <Photo source={{ uri: photoUrl(item.photo) }} />
            </View>
            <View>
              {item.is_gone ? (
                <AppText kind="bodySmStrong" color="textSecondary">
                  No longer available
                </AppText>
              ) : (
                <AppText kind="bodyStrong">{priceWords(item.ways)}</AppText>
              )}
              <AppText kind="bodySm" numberOfLines={2}>
                {item.title}
              </AppText>
              <AppText kind="bodySm" color="textSecondary">
                {sizeWords(item)}
              </AppText>
            </View>
          </Pressable>
          {canSave && (
            <View style={styles.heart}>
              <SaveButton item={item} />
            </View>
          )}
        </View>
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
  item: { width: '48%' },
  wide: { width: '100%' },
  card: { gap: space[8] },
  heart: { position: 'absolute', top: space[8], right: space[8] },
  gone: { opacity: 0.4 },
  pressed: { opacity: 0.7 },
});
