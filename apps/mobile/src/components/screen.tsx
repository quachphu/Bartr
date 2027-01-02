import { space } from '@bartr/design-tokens';
import { useRef, type ComponentRef, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { IconButton } from './icon-button';

type ScreenProps = {
  children: ReactNode;
  title?: string;
  onBack?: () => void;
  onClose?: () => void;
  /** One or two icon buttons on the other side of Back. */
  actions?: ReactNode;
  /** The buttons. The main one comes first, as in Figma. */
  footer?: ReactNode;
  /** A picture that starts at the top edge, behind the clock of the phone. */
  hero?: ReactNode;
  /** Something above the scrolling part, such as the logo on Home. */
  header?: ReactNode;
  /** A chat starts at the newest message, and stays there when another one arrives. */
  startAtEnd?: boolean;
  /** A screen above the tab bar already has space at the bottom. */
  aboveTabs?: boolean;
};

/** From this text size on, buttons at the bottom would cover the content. */
const veryLargeText = 1.5;

export function Screen(props: ScreenProps) {
  const { children, title, onBack, onClose, footer, header, hero, actions } = props;
  const { aboveTabs, startAtEnd = false } = props;
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  const footerScrolls = fontScale >= veryLargeText;
  const leave = onBack ?? onClose;
  const edges: Edge[] = ['left', 'right'];
  if (!hero) edges.push('top');
  if (!aboveTabs) edges.push('bottom');
  const bar = leave && (
    <View pointerEvents="box-none" style={styles.bar}>
      <IconButton
        on={hero ? 'photo' : 'page'}
        label={onBack ? 'Back' : 'Close'}
        icon={onBack ? 'chevronLeft' : 'close'}
        onPress={leave}
      />
      {title && (
        <AppText heading kind="bodyStrong" maxFontSizeMultiplier={1.6} style={styles.title}>
          {title}
        </AppText>
      )}
      <View pointerEvents="box-none" style={styles.otherSide}>
        {actions}
      </View>
    </View>
  );

  return (
    <SafeAreaView edges={edges} style={[styles.screen, { backgroundColor: theme.bgPrimary }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.fill}
      >
        {leave &&
          (hero ? (
            <SafeAreaView edges={['top']} pointerEvents="box-none" style={styles.overHero}>
              {bar}
            </SafeAreaView>
          ) : (
            bar
          ))}
        {header}
        <ScrollView
          ref={scroll}
          onContentSizeChange={
            startAtEnd ? () => scroll.current?.scrollToEnd({ animated: false }) : undefined
          }
          style={styles.fill}
          contentContainerStyle={[styles.content, !leave && !header && !hero && styles.noBar]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          {hero && <View style={styles.hero}>{hero}</View>}
          {children}
          {footer && footerScrolls && <View style={styles.actions}>{footer}</View>}
        </ScrollView>
        {footer && !footerScrolls && (
          <View testID="screen-footer" style={[styles.actions, styles.footer]}>
            {footer}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  fill: { flex: 1 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
    paddingVertical: space[4],
    paddingHorizontal: space[8],
  },
  // The picture starts at the top edge, and the button stays over it.
  overHero: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1 },
  title: { flex: 1, textAlign: 'center' },
  otherSide: { minWidth: 48, flexDirection: 'row', gap: space[8] },
  content: {
    flexGrow: 1,
    gap: space[24],
    paddingTop: space[8],
    paddingHorizontal: space[20],
    paddingBottom: space[32],
    // On a tablet, lines stay easy to read.
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  noBar: { paddingTop: space[24] },
  // The content has side space. The picture goes over it to the edge.
  hero: { marginTop: -space[8], marginHorizontal: -space[20] },
  actions: { gap: space[8] },
  footer: {
    paddingTop: space[12],
    paddingHorizontal: space[20],
    paddingBottom: space[4],
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
});
