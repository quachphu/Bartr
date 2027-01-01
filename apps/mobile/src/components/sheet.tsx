import { radius, space } from '@bartr/design-tokens';
import type { ReactNode } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { IconButton } from './icon-button';

type SheetProps = {
  visible: boolean;
  title: string;
  text?: string;
  onClose: () => void;
  children: ReactNode;
};

/** A few choices that come from the bottom. A tap beside it closes it and changes nothing. */
export function Sheet({ visible, title, text, onClose, children }: SheetProps) {
  const theme = useTheme();
  return (
    <Modal
      aria-label={title}
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.place}>
        <View
          aria-hidden
          onStartShouldSetResponder={() => true}
          onResponderRelease={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.bgCamera, opacity: 0.6 }]}
        />
        <SafeAreaView
          edges={['bottom']}
          style={[styles.sheet, { backgroundColor: theme.bgSurface }]}
        >
          <View style={styles.top}>
            <AppText kind="titleMd" heading style={styles.title}>
              {title}
            </AppText>
            <IconButton label="Close" icon="close" onPress={onClose} />
          </View>
          <ScrollView bounces={false} contentContainerStyle={styles.content}>
            {text && <AppText color="textSecondary">{text}</AppText>}
            {children}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  place: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', paddingTop: space[48] },
  sheet: {
    width: '100%',
    maxWidth: 640,
    flexShrink: 1,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: space[12],
    paddingLeft: space[20],
    paddingRight: space[8],
  },
  title: { flex: 1 },
  content: { paddingHorizontal: space[20], paddingBottom: space[24], gap: space[12] },
});
