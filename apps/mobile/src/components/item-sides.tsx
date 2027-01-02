import { space } from '@bartr/design-tokens';
import { StyleSheet, View } from 'react-native';

import { photoUrl, type ItemCard } from '@/lib/backend';
import { sizeWords } from '@/lib/item-words';

import { AppText } from './app-text';
import { Card } from './card';
import { Icon } from './icon';
import { Photo } from './photo';

type Side = { items: readonly Pick<ItemCard, 'title' | 'photo'>[]; caption: string };

/** What goes one way and what goes the other way. */
export function TwoItems({ first, second }: { first: Side; second: Side }) {
  return (
    <View style={styles.sides}>
      <ItemSide {...first} />
      <View style={styles.sign}>
        <Icon name="swap" />
      </View>
      <ItemSide {...second} />
    </View>
  );
}

function ItemSide({ items, caption }: Side) {
  const [item] = items;
  const more = items.length - 1;
  return (
    <View accessible style={styles.side}>
      {item?.photo && <Photo source={{ uri: photoUrl(item.photo) }} />}
      <View>
        <AppText kind="bodySmStrong">
          {`${item?.title ?? 'An item'}${more > 0 ? ` and ${String(more)} more` : ''}`}
        </AppText>
        <AppText kind="caption" color="textSecondary">
          {caption}
        </AppText>
      </View>
    </View>
  );
}

/** One item with its words beside it. */
export function ItemSummary({ item, text }: { item: ItemCard; text?: string }) {
  return (
    <Card>
      <View accessible style={styles.summary}>
        {item.photo && <Photo source={{ uri: photoUrl(item.photo) }} width={72} />}
        <View style={styles.words}>
          <AppText kind="titleSm">{item.title}</AppText>
          <AppText kind="bodySm" color="textSecondary">
            {`${sizeWords(item)}. ${item.condition}.`}
          </AppText>
          {text && <AppText kind="bodyStrong">{text}</AppText>}
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  sides: { flexDirection: 'row', alignItems: 'flex-start', gap: space[12] },
  side: { flex: 1, gap: space[8] },
  sign: { paddingTop: space[64] },
  summary: { flexDirection: 'row', gap: space[16] },
  words: { flex: 1, gap: space[4] },
});
