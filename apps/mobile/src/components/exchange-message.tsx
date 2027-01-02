import type { Exchange } from '@/lib/backend';

import { MessageRow } from './message-row';

/** The chat of the two students of an exchange. */
export function ExchangeMessage({ exchange }: { exchange: Exchange }) {
  const { item_id: item, other, is_owner } = exchange;
  return item && <MessageRow item={item} other={other} isOwner={is_owner} />;
}
