import { radius, space } from '@bartr/design-tokens';
import type { ImageProps } from 'expo-image';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { Photo } from '@/components/photo';
import { useTheme } from '@/theme/use-theme';

/** A part where the student does one small thing. */
export function TryIt({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Card tinted>
      <View style={styles.line}>
        <Icon name="needle" size={20} color="textAccent" />
        <AppText kind="bodySmStrong" color="textAccent" style={styles.fill}>
          {label}
        </AppText>
      </View>
      {children}
    </Card>
  );
}

/** What the student learned from it. */
export function Learned({ children }: { children: string }) {
  const theme = useTheme();
  return (
    <View accessible style={[styles.learned, { backgroundColor: theme.statusSuccessBg }]}>
      <Icon name="checkCircle" color="statusSuccessText" />
      <AppText kind="bodySm" color="statusSuccessText" style={styles.fill}>
        {children}
      </AppText>
    </View>
  );
}

type TourItemProps = {
  photo: ImageProps['source'];
  title: string;
  text: string;
  strong?: string;
  small?: boolean;
};

export function TourItem({ photo, title, text, strong, small = false }: TourItemProps) {
  return (
    <View accessible style={styles.item}>
      <Photo source={photo} width={small ? 64 : 96} />
      <View style={styles.itemWords}>
        <AppText kind="bodyStrong">{title}</AppText>
        <AppText kind="bodySm" color="textSecondary">
          {text}
        </AppText>
        {strong && <AppText kind="bodyStrong">{strong}</AppText>}
      </View>
    </View>
  );
}

type StitchedProps = { label: string; children: ReactNode; onPress: () => void };

/** The stitched edge means: please check this yourself. */
export function Stitched({ label, children, onPress }: StitchedProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.stitched,
        {
          borderColor: theme.borderStitch,
          backgroundColor: theme[pressed ? 'bgTertiary' : 'bgSurface'],
        },
      ]}
    >
      {children}
    </Pressable>
  );
}

type PersonProps = { name: string; text: string; onPress?: () => void };

export function Person({ name, text, onPress }: PersonProps) {
  const theme = useTheme();
  const content = (
    <>
      <View style={[styles.avatar, { backgroundColor: theme.bgTertiary }]}>
        <AppText kind="bodyStrong" maxFontSizeMultiplier={1.4}>
          {name.slice(0, 1)}
        </AppText>
      </View>
      <View style={styles.fill}>
        <AppText kind="bodyStrong">{name}</AppText>
        <AppText kind="caption" color="textSecondary">
          {text}
        </AppText>
      </View>
      {onPress && <Icon name="chevronRight" size={20} color="textSecondary" />}
    </>
  );
  if (!onPress) {
    return (
      <View accessible style={styles.person}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityHint={text}
      onPress={onPress}
      style={({ pressed }) => [styles.person, pressed && { backgroundColor: theme.bgTertiary }]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space[8] },
  learned: {
    flexDirection: 'row',
    gap: space[12],
    padding: space[16],
    borderRadius: radius.md,
  },
  item: { flexDirection: 'row', alignItems: 'center', gap: space[12] },
  itemWords: { flex: 1, gap: space[4] },
  stitched: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[8],
    paddingHorizontal: space[16],
    paddingVertical: space[12],
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: radius.sm,
  },
  person: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    borderRadius: radius.sm,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
