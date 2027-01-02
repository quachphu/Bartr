import { radius, space } from '@bartr/design-tokens';
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icon';
import { Photo } from '@/components/photo';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { photoUrl, type Notice } from '@/lib/backend';
import { enter } from '@/lib/enter';
import { goBack } from '@/lib/go-back';
import { agoWords, noticeWords } from '@/lib/notice-words';
import { useNotices, useReadNoticesWhenLeaving } from '@/lib/queries';
import { useTheme } from '@/theme/use-theme';

/** Figma 2.10 and 2.17. A notice stays marked as new until the student leaves. */
export function NoticesScreen() {
  useReadNoticesWhenLeaving();
  return (
    <QueryGate query={useNotices()} title="Notifications">
      {(notices) => (
        <Screen title="Notifications" onBack={goBack}>
          {notices.length === 0 ? (
            <EmptyState
              icon="bell"
              title="You are up to date"
              text="News about your items, searches and exchanges will appear here."
              action="Browse items"
              onAction={() => enter('/home')}
            />
          ) : (
            <View>
              {notices.map((notice) => (
                <NoticeRow key={notice.id} notice={notice} />
              ))}
            </View>
          )}
        </Screen>
      )}
    </QueryGate>
  );
}

function NoticeRow({ notice }: { notice: Notice }) {
  const theme = useTheme();
  const { title, text, place } = noticeWords(notice);
  const ago = agoWords(notice.created_at);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${notice.is_new ? 'New: ' : ''}${title}, ${text}, ${ago}`}
      onPress={() => router.push(place as Href)}
      style={({ pressed }) => [
        styles.row,
        { borderColor: theme.borderSubtle },
        pressed && { backgroundColor: theme.bgSecondary },
      ]}
    >
      {notice.photo ? (
        <Photo source={{ uri: photoUrl(notice.photo) }} width={56} shape={1} />
      ) : (
        <View style={[styles.sign, { backgroundColor: theme.bgTertiary }]}>
          <Icon name="bell" />
        </View>
      )}
      <View style={styles.words}>
        <AppText kind={notice.is_new ? 'bodyStrong' : 'body'}>{title}</AppText>
        <AppText kind="bodySm" color="textSecondary">
          {text}
        </AppText>
      </View>
      <AppText kind="caption" color="textSecondary">
        {ago}
      </AppText>
      {notice.is_new && <View style={[styles.dot, { backgroundColor: theme.actionAccent }]} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    minHeight: 72,
    paddingVertical: space[12],
    borderBottomWidth: 1,
  },
  sign: {
    width: 56,
    height: 56,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  words: { flex: 1, gap: space[2] },
  dot: { width: 8, height: 8, borderRadius: radius.full },
});
