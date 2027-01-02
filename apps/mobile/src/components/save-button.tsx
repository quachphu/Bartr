import type { FeedItem } from '@/lib/backend';
import { useSaveItem } from '@/lib/queries';

import { IconButton } from './icon-button';

/** The heart. It is filled while the item is in the saved list. */
export function SaveButton({ item }: { item: Pick<FeedItem, 'id' | 'title' | 'saved'> }) {
  const save = useSaveItem(item.id);
  return (
    <IconButton
      on="photo"
      label={`Save ${item.title}`}
      icon={item.saved ? 'heartFilled' : 'heart'}
      pressed={item.saved}
      onPress={() => save.mutate(!item.saved)}
    />
  );
}
