import { radius, space } from '@bartr/design-tokens';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import type { Item, Price, Way } from '@/lib/backend';
import { detailRows, priceWords } from '@/lib/item-words';
import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { Photo } from './photo';
import { PhotoViewer } from './photo-viewer';
import { Screen } from './screen';

type Shown = Pick<
  Item,
  | 'title'
  | 'size'
  | 'size_is_estimate'
  | 'measurements'
  | 'condition'
  | 'color'
  | 'material'
  | 'brand'
  | 'description'
> & { readonly ways: readonly Way[]; readonly price: Price | null };

type ItemViewProps = {
  item: Shown;
  /** Addresses of the photos, the front first. */
  photos: readonly string[];
  onBack?: () => void;
  onClose?: () => void;
  actions?: ReactNode;
  footer?: ReactNode;
  /** Between the photo and the name, such as "Other students will see your listing like this." */
  note?: ReactNode;
  /** Replaces "Swap only" or "Free" while the owner has not chosen a way yet. */
  headline?: string;
  /** Below the price, such as what it includes. */
  aboutPrice?: ReactNode;
  /** What belongs to this way: the wish of the owner, or days and places. */
  children?: ReactNode;
};

/** The page of an item. The preview before publishing is the same component, so it never lies. */
export function ItemView(props: ItemViewProps) {
  const { item, photos, onBack, onClose, actions, footer, note, headline, aboutPrice, children } =
    props;
  const theme = useTheme();
  return (
    <Screen
      onBack={onBack}
      onClose={onClose}
      actions={actions}
      footer={footer}
      hero={<Photos photos={photos} title={item.title} />}
    >
      {note}
      <View style={styles.names}>
        <AppText kind="titleLg" heading>
          {headline ?? priceWords(item)}
        </AppText>
        <AppText kind="titleSm">{item.title}</AppText>
      </View>
      {aboutPrice}
      <View>
        {detailRows(item).map(([name, value]) => (
          <View key={name} accessible style={[styles.row, { borderColor: theme.borderSubtle }]}>
            <AppText kind="bodySm" color="textSecondary" style={styles.name}>
              {name}
            </AppText>
            <AppText kind="bodySm" style={styles.value}>
              {value}
            </AppText>
          </View>
        ))}
      </View>
      {item.description !== '' && <AppText>{item.description}</AppText>}
      {children}
    </Screen>
  );
}

function Photos({ photos, title }: { photos: readonly string[]; title: string }) {
  const theme = useTheme();
  const { width: screen } = useWindowDimensions();
  const width = Math.min(screen, 640);
  const [page, setPage] = useState(0);
  const [large, setLarge] = useState<number>();
  const count = photos.length;
  return (
    <View>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={({ nativeEvent }) => setPage(Math.round(nativeEvent.contentOffset.x / width))}
        scrollEventThrottle={32}
      >
        {photos.map((photo, index) => (
          <Pressable
            key={photo}
            accessibilityRole="button"
            accessibilityLabel={`${title}, photo ${String(index + 1)} of ${String(count)}`}
            accessibilityHint="Opens a larger photo"
            onPress={() => setLarge(index)}
            style={{ width }}
          >
            <Photo source={{ uri: photo }} shape={1} corner="none" />
          </Pressable>
        ))}
      </ScrollView>
      <View aria-hidden style={[styles.count, { backgroundColor: theme.bgTertiary }]}>
        <AppText kind="caption" maxFontSizeMultiplier={1.6}>
          {count === 1 ? '1 photo' : `${String(page + 1)} of ${String(count)}`}
        </AppText>
      </View>
      {large !== undefined && (
        <PhotoViewer
          photos={photos}
          start={large}
          title={title}
          onClose={() => setLarge(undefined)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  names: { gap: space[4] },
  row: { flexDirection: 'row', gap: space[16], paddingVertical: space[12], borderBottomWidth: 1 },
  name: { width: 104 },
  value: { flex: 1 },
  count: {
    position: 'absolute',
    left: space[20],
    bottom: space[16],
    paddingVertical: space[4],
    paddingHorizontal: space[8],
    borderRadius: radius.xs,
  },
});
