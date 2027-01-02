import { radius, space } from '@bartr/design-tokens';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { ChipGroup } from '@/components/chip-group';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icon';
import { Photo } from '@/components/photo';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { photoUrl, type ChatLine } from '@/lib/backend';
import { dealGroups, type DealRow } from '@/lib/exchange-words';
import { agoWords } from '@/lib/notice-words';
import { useChats, useMe, useMyExchanges } from '@/lib/queries';
import { useTheme } from '@/theme/use-theme';

const groups = [
  ['needsYou', 'Your answer is needed'],
  ['active', 'Active'],
  ['finished', 'Finished'],
] as const;

const views = ['Exchanges', 'Messages'] as const;

/** Figma 13.01, 13.02 and 13.06. */
export function ExchangesScreen() {
  const [view, setView] = useState<(typeof views)[number]>('Exchanges');
  const isMember = useMe().data?.state === 'active';
  const exchanges = useMyExchanges(isMember);
  const chats = useChats(isMember);
  if (!isMember) {
    return (
      <Screen aboveTabs>
        <Title />
        <EmptyState
          icon="exchange"
          title="Your exchanges appear here"
          text="Create an account to swap with other students, or to receive free items."
          action="Create an account"
          onAction={() => router.push('/join/age')}
        />
      </Screen>
    );
  }
  const switcher = (
    <>
      <Title />
      <ChipGroup
        single
        label="Show"
        options={views}
        selected={[view]}
        onChange={([answer]) => setView(answer as typeof view)}
      />
    </>
  );
  if (view === 'Messages') {
    return (
      <QueryGate query={chats} back={false}>
        {(data) => (
          <Screen aboveTabs>
            {switcher}
            <Chats chats={data} />
          </Screen>
        )}
      </QueryGate>
    );
  }
  return (
    <QueryGate query={exchanges} back={false}>
      {(data) => {
        const rows = dealGroups(data);
        const isEmpty = groups.every(([group]) => rows[group].length === 0);
        return (
          <Screen aboveTabs>
            {switcher}
            {isEmpty && (
              <EmptyState
                icon="exchange"
                title="No exchanges yet"
                text="When you send or receive an offer, every step appears here."
                action="Browse items"
                onAction={() => router.navigate('/home')}
              />
            )}
            {groups.map(
              ([group, name]) =>
                rows[group].length > 0 && (
                  <View key={group} style={styles.group}>
                    <AppText kind="titleSm" heading>
                      {name}
                    </AppText>
                    {rows[group].map((row) => (
                      <Row key={row.key} row={row} isUrgent={group === 'needsYou'} />
                    ))}
                  </View>
                ),
            )}
          </Screen>
        );
      }}
    </QueryGate>
  );
}

function Chats({ chats }: { chats: readonly ChatLine[] }) {
  const theme = useTheme();
  if (chats.length === 0) {
    return (
      <EmptyState
        icon="chat"
        title="No messages yet"
        text="You can write to a student from the page of an item."
        action="Browse items"
        onAction={() => router.navigate('/home')}
      />
    );
  }
  return (
    <View>
      {chats.map(({ id, other, item, last, unread }) => {
        const text = `${last.is_mine ? 'You: ' : ''}${last.body}`;
        return (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={`${unread > 0 ? 'New: ' : ''}${other.preferred_name}, ${item.title}, ${text}`}
            onPress={() => router.push(`/chats/${id}`)}
            style={({ pressed }) => [
              styles.chat,
              { borderColor: theme.borderSubtle },
              pressed && { backgroundColor: theme.bgSecondary },
            ]}
          >
            {item.photo && <Photo source={{ uri: photoUrl(item.photo) }} width={48} />}
            <View style={styles.words}>
              <AppText kind="bodyStrong">{other.preferred_name}</AppText>
              <AppText kind="caption" color="textSecondary">
                {item.title}
              </AppText>
              <AppText
                kind={unread > 0 ? 'bodySmStrong' : 'bodySm'}
                color={unread > 0 ? 'textPrimary' : 'textSecondary'}
                numberOfLines={1}
              >
                {text}
              </AppText>
            </View>
            <View style={styles.side}>
              <AppText kind="caption" color="textSecondary">
                {agoWords(last.sent_at)}
              </AppText>
              {unread > 0 && <View style={[styles.dot, { backgroundColor: theme.actionAccent }]} />}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const Title = () => (
  <AppText kind="titleLg" heading>
    Exchanges
  </AppText>
);

function Row({ row, isUrgent }: { row: DealRow; isUrgent: boolean }) {
  const theme = useTheme();
  const { title, text, photo, place } = row;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${text}`}
      onPress={() => router.push(place as Href)}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: theme[pressed ? 'bgTertiary' : 'bgSurface'],
          borderColor: theme[isUrgent ? 'borderStrong' : 'borderSubtle'],
        },
      ]}
    >
      {photo && <Photo source={{ uri: photoUrl(photo) }} width={56} />}
      <View style={styles.words}>
        <AppText kind="bodyStrong">{title}</AppText>
        <AppText kind="bodySm" color="textSecondary">
          {text}
        </AppText>
      </View>
      <Icon name="chevronRight" size={20} color="textSecondary" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { gap: space[12] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    padding: space[12],
    borderWidth: 1,
    borderRadius: radius.md,
  },
  words: { flex: 1, gap: space[2] },
  chat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    paddingVertical: space[12],
    borderBottomWidth: 1,
  },
  side: { alignItems: 'flex-end', gap: space[8] },
  dot: { width: 10, height: 10, borderRadius: radius.full },
});
