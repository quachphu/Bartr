import { radius, space, type ColorName, type IconName } from '@bartr/design-tokens';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { Icon } from './icon';

const tones = {
  info: { icon: 'info', background: 'statusInfoBg', words: 'statusInfoText' },
  success: { icon: 'checkCircle', background: 'statusSuccessBg', words: 'statusSuccessText' },
  warning: { icon: 'alert', background: 'statusWarningBg', words: 'statusWarningText' },
  error: { icon: 'alert', background: 'statusErrorBg', words: 'statusErrorText' },
  offline: { icon: 'offline', background: 'bgTertiary', words: 'textPrimary' },
} as const satisfies Record<string, { icon: IconName; background: ColorName; words: ColorName }>;

type BannerProps = { tone: keyof typeof tones; title: string; text: string };

/** What happened and what to do. A problem is read aloud when it appears. */
export function Banner({ tone, title, text }: BannerProps) {
  const theme = useTheme();
  const { icon, background, words } = tones[tone];
  return (
    <View
      accessible
      accessibilityRole={tone === 'info' ? undefined : 'alert'}
      accessibilityLiveRegion={tone === 'info' ? 'none' : 'polite'}
      style={[styles.banner, { backgroundColor: theme[background] }]}
    >
      <Icon name={icon} size={20} color={words} />
      <View style={styles.words}>
        <AppText kind="bodySmStrong" color={words}>
          {title}
        </AppText>
        <AppText kind="bodySm">{text}</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    gap: space[12],
    padding: space[16],
    borderRadius: radius.sm,
  },
  words: { flex: 1, gap: space[2] },
});
