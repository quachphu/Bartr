import { space } from '@bartr/design-tokens';
import type { ImageSource } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { LinkRow } from '@/components/list-row';
import { Photo } from '@/components/photo';
import { Screen } from '@/components/screen';
import { SearchField } from '@/components/search-field';
import { findPlace, searchTitle } from '@/lib/filters';
import { rememberSearch, useRecentSearches } from '@/lib/recent-searches';

import bag from '../../../assets/photos/canvas-tote.jpg';
import coat from '../../../assets/photos/camel-coat.jpg';
import dress from '../../../assets/photos/black-dress.jpg';
import knit from '../../../assets/photos/cream-sweater.jpg';
import shoes from '../../../assets/photos/brown-loafers.jpg';
import trousers from '../../../assets/photos/grey-trousers.jpg';

const types: readonly (readonly [string, ImageSource | number])[] = [
  ['Coat', coat],
  ['Knit', knit],
  ['Shoes', shoes],
  ['Dress', dress],
  ['Trousers', trousers],
  ['Bag', bag],
];

/** Figma 2.02 and 2.31. */
export function SearchScreen() {
  const recent = useRecentSearches();
  const { fontScale } = useWindowDimensions();
  const search = (words: string) => {
    rememberSearch(words);
    router.push(findPlace({ words }));
  };
  return (
    <Screen aboveTabs>
      <SearchField label="Search clothes" onSearch={search} />
      {recent.length > 0 && (
        <View>
          <AppText kind="titleSm" heading>
            Recent
          </AppText>
          {recent.map((words) => (
            <LinkRow key={words} icon="clock" title={words} onPress={() => search(words)} />
          ))}
        </View>
      )}
      <View style={styles.types}>
        <AppText kind="titleSm" heading>
          Browse by type
        </AppText>
        <View style={styles.grid}>
          {types.map(([type, photo]) => {
            const name = searchTitle({ types: [type] });
            return (
              <Pressable
                key={type}
                accessibilityRole="button"
                accessibilityLabel={name}
                onPress={() => router.push(findPlace({ types: [type] }))}
                style={[styles.type, fontScale >= 1.5 && styles.wide]}
              >
                <Photo source={photo} />
                <AppText kind="bodySm">{name}</AppText>
              </Pressable>
            );
          })}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  types: { gap: space[12] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: '3%', rowGap: space[16] },
  type: { width: '31.3%', gap: space[8] },
  wide: { width: '48.5%' },
});
