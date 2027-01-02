import { router } from 'expo-router';

import { openChat, type Person } from '@/lib/backend';
import { useExchangeAction } from '@/lib/queries';

import { LinkRow } from './list-row';
import { ProblemBanner } from './problem-banner';

type MessageRowProps = {
  item: string;
  other: Pick<Person, 'preferred_name' | 'username'>;
  /** The owner of the item names the student. Everybody else writes to the owner. */
  isOwner?: boolean;
  title?: string;
  detail?: string;
};

/** Opens the chat with this student about this item. */
export function MessageRow({ item, other, isOwner = false, title, detail }: MessageRowProps) {
  const open = useExchangeAction(() => openChat(item, isOwner ? other.username : null));
  if (other.username === null) return null;
  return (
    <>
      <LinkRow
        icon="chat"
        title={title ?? `Message ${other.preferred_name}`}
        detail={detail}
        onPress={() =>
          open.mutate(undefined, { onSuccess: ({ id }) => router.push(`/chats/${id}`) })
        }
      />
      <ProblemBanner problem={open.error} />
    </>
  );
}
