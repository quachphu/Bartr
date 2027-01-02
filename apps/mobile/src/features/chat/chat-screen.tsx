import { radius, space } from '@bartr/design-tokens';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Banner } from '@/components/banner';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { LinkRow } from '@/components/list-row';
import { Photo } from '@/components/photo';
import { ProblemBanner } from '@/components/problem-banner';
import { QueryGate } from '@/components/query-gate';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { TextField } from '@/components/text-field';
import { codeOf, photoUrl, type Chat, type Message } from '@/lib/backend';
import { clockWords, momentWords } from '@/lib/exchange-words';
import { goBack } from '@/lib/go-back';
import { priceWords } from '@/lib/item-words';
import { newKey } from '@/lib/new-key';
import { useChat, useSendMessage } from '@/lib/queries';
import { useTheme } from '@/theme/use-theme';

/** Figma 13.03, 13.07, 13.08, 13.32 and 13.41. */
export function ChatScreen({ id }: { id: string }) {
  const chat = useChat(id);
  if (chat.error && codeOf(chat.error) === 'not_found') {
    return (
      <Screen onBack={goBack}>
        <EmptyState
          icon="chat"
          title="This chat is not available any more"
          text="The listing or the account may have been removed."
          action="Go to my exchanges"
          onAction={() => router.dismissTo('/exchanges')}
        />
      </Screen>
    );
  }
  // A chat that is open stays on the screen without a connection, so nothing that was typed is lost.
  if (chat.data) return <ChatPage chat={chat.data} isOffline={chat.isRefetchError} />;
  return <QueryGate query={chat}>{() => null}</QueryGate>;
}

type Unsent = { key: string; body: string };

function ChatPage({ chat, isOffline }: { chat: Chat; isOffline: boolean }) {
  const { id, other, messages, can_write } = chat;
  const [text, setText] = useState('');
  const [unsent, setUnsent] = useState<readonly Unsent[]>([]);
  const [open, setOpen] = useState(false);
  const send = useSendMessage(id);
  const name = other.preferred_name;

  const trySend = (message: Unsent) =>
    send.mutate(message, {
      onSuccess: () => setUnsent((list) => list.filter(({ key }) => key !== message.key)),
      onError: (problem) => {
        // A lost connection keeps the message here. For any other reason it goes back into the field.
        if (codeOf(problem) === 'offline') return;
        setUnsent((list) => list.filter(({ key }) => key !== message.key));
        setText(message.body);
      },
    });
  const write = () => {
    const body = text.trim();
    if (body === '') return;
    const message = { key: newKey(), body };
    setText('');
    setUnsent((list) => [...list, message]);
    trySend(message);
  };
  const problem = send.error && codeOf(send.error) !== 'offline' ? send.error : undefined;
  return (
    <>
      <Screen
        startAtEnd
        title={name}
        onBack={goBack}
        actions={
          <IconButton label={`Options for ${name}`} icon="more" onPress={() => setOpen(true)} />
        }
        header={
          <>
            <ItemBar chat={chat} />
            {isOffline && (
              <View style={styles.banner}>
                <Banner
                  tone="offline"
                  title="You are offline"
                  text="Please send your message again when you are connected."
                />
              </View>
            )}
          </>
        }
        footer={
          can_write ? (
            <>
              <ProblemBanner problem={problem} />
              <View style={styles.write}>
                <View style={styles.fill}>
                  <TextField
                    hideLabel
                    multiline
                    label="Write a message"
                    placeholder="Write a message"
                    maxLength={1000}
                    value={text}
                    onChangeText={setText}
                  />
                </View>
                <IconButton label="Send" icon="send" onPress={write} />
              </View>
            </>
          ) : (
            <Banner
              tone="info"
              title="This chat is closed"
              text="You can read the messages, but not write new ones."
            />
          )
        }
      >
        <View style={styles.list}>
          <AppText kind="caption" color="textSecondary" style={styles.system}>
            Stay in this chat. Never pay outside BARTR.
          </AppText>
          {messages.map((message, index) => (
            <View key={message.id} style={styles.list}>
              {isNewDay(message, messages[index - 1]) && (
                <AppText kind="caption" color="textSecondary" style={styles.system}>
                  {momentWords(message.sent_at).replace(/,? at .*/, '')}
                </AppText>
              )}
              <Bubble
                body={message.body}
                isMine={message.is_mine}
                detail={clockWords(message.sent_at)}
              />
            </View>
          ))}
          {unsent.map((message) => (
            <Bubble
              key={message.key}
              isMine
              body={message.body}
              detail={send.isPending ? 'Sending' : undefined}
              onAgain={send.isPending ? undefined : () => trySend(message)}
            />
          ))}
        </View>
      </Screen>
      <Options chat={chat} visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

const isNewDay = ({ sent_at: now }: Message, before: Message | undefined) =>
  !before || new Date(before.sent_at).toDateString() !== new Date(now).toDateString();

/** The item that both talk about. It opens the exchange, or the page of the item. */
function ItemBar({ chat: { item, exchange_id, is_owner } }: { chat: Chat }) {
  const theme = useTheme();
  const text = exchange_id ? 'View your exchange' : priceWords(item.ways);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.title}, ${text}`}
      onPress={() =>
        router.push(
          exchange_id
            ? `/exchanges/${exchange_id}`
            : is_owner
              ? `/my-items/${item.id}`
              : `/items/${item.id}`,
        )
      }
      style={({ pressed }) => [
        styles.item,
        { borderColor: theme.borderSubtle },
        pressed && { backgroundColor: theme.bgSecondary },
      ]}
    >
      {item.photo && <Photo source={{ uri: photoUrl(item.photo) }} width={40} />}
      <View style={styles.fill}>
        <AppText kind="bodySmStrong">{item.title}</AppText>
        <AppText kind="caption" color="textSecondary">
          {text}
        </AppText>
      </View>
      <Icon name="chevronRight" size={20} color="textSecondary" />
    </Pressable>
  );
}

type BubbleProps = { body: string; isMine: boolean; detail?: string; onAgain?: () => void };
function Bubble({ body, isMine, detail, onAgain }: BubbleProps) {
  const theme = useTheme();
  return (
    <View style={isMine ? styles.mine : styles.theirs}>
      <View
        accessible
        accessibilityLabel={`${isMine ? 'You' : 'The other student'}: ${body}`}
        style={[
          styles.bubble,
          { backgroundColor: theme[isMine ? 'actionPrimary' : 'bgSecondary'] },
        ]}
      >
        <AppText color={isMine ? 'textInverse' : 'textPrimary'}>{body}</AppText>
      </View>
      {detail && (
        <AppText kind="caption" color="textSecondary">
          {detail}
        </AppText>
      )}
      {onAgain && (
        <Pressable accessibilityRole="button" onPress={onAgain} style={styles.again}>
          <Icon name="alert" size={16} color="statusErrorText" />
          <AppText kind="captionStrong" color="statusErrorText">
            Not sent. Select to try again
          </AppText>
        </Pressable>
      )}
    </View>
  );
}

/** Figma 13.04. */
type OptionsProps = { chat: Chat; visible: boolean; onClose: () => void };
function Options({ chat: { id, other, exchange_id }, visible, onClose }: OptionsProps) {
  const { preferred_name: name, username } = other;
  const go = (place: Href) => {
    onClose();
    router.push(place);
  };
  return (
    <Sheet visible={visible} title={`Chat with ${name}`} onClose={onClose}>
      <LinkRow icon="user" title="View profile" onPress={() => go(`/students/${username ?? ''}`)} />
      {exchange_id && (
        <LinkRow
          icon="help"
          title="Get help with this exchange"
          onPress={() => go(`/exchanges/problem?id=${exchange_id}`)}
        />
      )}
      <LinkRow icon="flag" title="Report a message" onPress={() => go(`/report?chat=${id}`)} />
      <LinkRow
        danger
        icon="block"
        title={`Block ${name}`}
        onPress={() => go(`/students/block?username=${username ?? ''}`)}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  banner: { paddingHorizontal: space[20], paddingTop: space[12] },
  write: { flexDirection: 'row', alignItems: 'flex-end', gap: space[8] },
  list: { gap: space[12] },
  system: { textAlign: 'center' },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    paddingVertical: space[8],
    paddingHorizontal: space[20],
    borderBottomWidth: 1,
  },
  mine: { alignSelf: 'flex-end', alignItems: 'flex-end', maxWidth: '84%', gap: space[4] },
  theirs: { alignSelf: 'flex-start', alignItems: 'flex-start', maxWidth: '84%', gap: space[4] },
  bubble: { paddingVertical: space[8], paddingHorizontal: space[12], borderRadius: radius.md },
  again: { flexDirection: 'row', alignItems: 'center', gap: space[4], minHeight: 48 },
});
