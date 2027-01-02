import { router } from 'expo-router';

import type { Exchange } from '@/lib/backend';

import { LinkRow } from './list-row';

/** Figma 6.03, 6.16 and 11.23. Only for the student whose listing began the exchange. */
export function MyListingRow({ exchange: { is_owner, gives } }: { exchange: Exchange }) {
  const [item] = gives;
  return (
    is_owner &&
    item && (
      <LinkRow
        icon="hanger"
        title="View my listing"
        onPress={() => router.push(`/my-items/${item.id}`)}
      />
    )
  );
}
