import { radius, space } from '@bartr/design-tokens';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { Button } from './button';

type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  text: string;
  confirm: string;
  cancel: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
};

/** One question with two answers. The buttons say what happens, never "Yes" or "OK". */
export function ConfirmDialog(props: ConfirmDialogProps) {
  const { visible, title, text, confirm, cancel, onConfirm, onCancel, loading } = props;
  const theme = useTheme();
  return (
    <Modal
      aria-label={title}
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.place}>
        <View
          aria-hidden
          onStartShouldSetResponder={() => true}
          onResponderRelease={onCancel}
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.bgCamera, opacity: 0.6 }]}
        />
        <View style={[styles.box, { backgroundColor: theme.bgSurface }]}>
          <ScrollView contentContainerStyle={styles.content} bounces={false}>
            <View style={styles.words}>
              <AppText kind="titleMd" heading>
                {title}
              </AppText>
              <AppText color="textSecondary">{text}</AppText>
            </View>
            <View style={styles.words}>
              <Button label={confirm} onPress={onConfirm} loading={loading} />
              <Button label={cancel} look="secondary" onPress={onCancel} />
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  place: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space[32] },
  box: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '100%',
    flexShrink: 1,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  content: { padding: space[24], gap: space[24] },
  words: { gap: space[8] },
});
