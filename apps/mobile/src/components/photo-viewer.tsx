import { space } from '@bartr/design-tokens';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { IconButton } from './icon-button';

type PhotoViewerProps = {
  photos: readonly string[];
  start: number;
  title: string;
  onClose: () => void;
};
const largest = 4;

/** One photo on the whole screen. Two fingers make it larger, and it returns when they leave. */
export function PhotoViewer({ photos, start, title, onClose }: PhotoViewerProps) {
  const theme = useTheme();
  const [page, setPage] = useState(start);
  const count = photos.length;
  const scale = useSharedValue(1);
  const pinch = Gesture.Pinch()
    .onUpdate(({ scale: now }) => {
      scale.set(Math.min(largest, Math.max(1, now)));
    })
    .onEnd(() => {
      scale.set(withTiming(1, { duration: 200 }));
    });
  const size = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <Modal aria-label="Photo" visible animationType="fade" onRequestClose={onClose}>
      <GestureHandlerRootView style={[styles.fill, { backgroundColor: theme.bgCamera }]}>
        <SafeAreaView style={styles.fill}>
          <View style={styles.bar}>
            <IconButton on="camera" label="Close" icon="close" onPress={onClose} />
            <AppText kind="bodyStrong" color="textOnPhoto" style={styles.title}>
              {`${String(page + 1)} of ${String(count)}`}
            </AppText>
            <View style={styles.side} />
          </View>
          <GestureDetector gesture={pinch}>
            <Animated.View style={[styles.fill, size]}>
              <Image
                source={{ uri: photos[page] }}
                accessibilityLabel={`${title}, photo ${String(page + 1)}`}
                contentFit="contain"
                style={styles.fill}
              />
            </Animated.View>
          </GestureDetector>
          <View style={[styles.bar, styles.bottom]}>
            {page > 0 ? (
              <IconButton
                on="camera"
                label="Previous photo"
                icon="chevronLeft"
                onPress={() => setPage(page - 1)}
              />
            ) : (
              <View style={styles.side} />
            )}
            <AppText kind="bodySm" color="textOnPhoto" style={styles.title}>
              Pinch to enlarge
            </AppText>
            {page < count - 1 ? (
              <IconButton
                on="camera"
                label="Next photo"
                icon="chevronRight"
                onPress={() => setPage(page + 1)}
              />
            ) : (
              <View style={styles.side} />
            )}
          </View>
        </SafeAreaView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingHorizontal: space[8] },
  bottom: { minHeight: 72 },
  title: { flex: 1, textAlign: 'center' },
  side: { width: 48 },
});
