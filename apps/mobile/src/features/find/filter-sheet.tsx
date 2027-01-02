import { useState } from 'react';

import { Button } from '@/components/button';
import { ChipGroup } from '@/components/chip-group';
import { SwitchRow } from '@/components/list-row';
import { Sheet } from '@/components/sheet';
import type { Filters, Way } from '@/lib/backend';
import { countWords } from '@/lib/filters';
import { sizeChips } from '@/lib/item-words';
import { useCanBorrow, useCanBuy, useFeed } from '@/lib/queries';

const ways: Record<string, Way> = { Buy: 'sell', Swap: 'swap', Borrow: 'borrow', Free: 'gift' };
const conditions = ['New with tag', 'Like new', 'Good', 'Worn'] as const;

type FilterSheetProps = {
  filters: Filters;
  isMember: boolean;
  onChange: (filters: Filters) => void;
  onClose: () => void;
};

/** Figma 2.04. The button says how many items are left before the student presses it. */
export function FilterSheet({ filters, isMember, onChange, onClose }: FilterSheetProps) {
  const [draft, setDraft] = useState(filters);
  const canBuy = useCanBuy();
  const canBorrow = useCanBorrow();
  const count = useFeed(draft).data?.pages[0]?.count;
  return (
    <Sheet visible title="Filters" onClose={onClose}>
      {isMember && (
        <SwitchRow
          icon="ruler"
          title="Only my sizes"
          on={draft.my_sizes === true}
          onChange={(on) => setDraft({ ...draft, my_sizes: on })}
        />
      )}
      <ChipGroup
        label="Size"
        options={sizeChips}
        selected={draft.sizes ?? []}
        onChange={(sizes) => setDraft({ ...draft, sizes })}
      />
      <ChipGroup
        label="Ways to receive it"
        options={Object.keys(ways).filter(
          (name) => (name !== 'Buy' || canBuy) && (name !== 'Borrow' || canBorrow),
        )}
        selected={Object.keys(ways).filter((name) => draft.ways?.includes(ways[name]!))}
        onChange={(names) => setDraft({ ...draft, ways: names.map((name) => ways[name]!) })}
      />
      <ChipGroup
        label="Condition"
        options={conditions}
        selected={draft.conditions ?? []}
        onChange={(chosen) => setDraft({ ...draft, conditions: chosen })}
      />
      <Button
        label={count === undefined ? 'Show items' : `Show ${countWords(count).toLowerCase()}`}
        onPress={() => onChange(draft)}
      />
      <Button
        look="quiet"
        label="Clear all"
        onPress={() => onChange({ words: filters.words, types: filters.types, sort: filters.sort })}
      />
    </Sheet>
  );
}
