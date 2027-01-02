import type { AiDraft, OwnItem } from '@/lib/backend';
import {
  applyAi,
  blankDraft,
  centsOf,
  confirmed,
  draftOf,
  itemOf,
  missingDetails,
  missingWay,
  nextPart,
  type ItemDraft,
} from '@/lib/item-draft';

const full: ItemDraft = {
  ...blankDraft('key-1', 'ai-1'),
  photos: [
    { part: 'front', id: 'p1' },
    { part: 'back', id: 'p2' },
  ],
  title: ' Navy wool blazer ',
  type: 'Coat',
  size: 'M',
  color: 'Blue',
  condition: 'Good',
};
const ai: AiDraft = {
  title: 'Navy wool blazer',
  type: 'Coat',
  color: 'Blue',
  description: 'Two buttons.',
  size: 'L',
  brand: null,
  material: null,
};

test('the button says what is missing, in the order of the form', () => {
  expect(missingDetails(full)).toEqual([]);
  expect(missingDetails(blankDraft('k', 'a'))).toEqual([
    'two photos',
    'a title',
    'the type',
    'the size',
    'the color',
    'the condition',
  ]);
});

test('AI fills the form, and every filled field asks for a check', () => {
  const draft = applyAi(blankDraft('k', 'a'), ai);
  expect(draft).toMatchObject({
    title: 'Navy wool blazer',
    size: 'L',
    condition: '',
    material: '',
  });
  expect(draft.toCheck).toEqual(['title', 'type', 'size', 'color', 'description']);
  // A title may be wrong for a moment. A wrong size costs somebody a trip, so it is always confirmed.
  expect(missingDetails({ ...full, toCheck: ['title'] })).toEqual([]);
  expect(missingDetails({ ...full, toCheck: ['size'] })).toEqual(['the size']);
});

test('what the student typed before is never replaced by AI', () => {
  const draft = applyAi({ ...blankDraft('k', 'a'), title: 'My blazer', size: 'M' }, ai);
  expect(draft).toMatchObject({ title: 'My blazer', size: 'M', color: 'Blue' });
  expect(draft.toCheck).not.toContain('title');
});

test('a swap needs a wish, and a gift needs a day', () => {
  expect(missingWay({ ...full, way: 'swap' })).toEqual(['a kind of item', 'a size']);
  expect(missingWay({ ...full, way: 'gift' })).toEqual(['a day']);
  const swap = { kinds: ['Anything'], sizes: ['Any size'], wish: '' };
  expect(missingWay({ ...full, way: 'swap', swap })).toEqual([]);
});

test('the backend gets only the way that was chosen last', () => {
  const swap = { kinds: ['Anything'], sizes: ['Any size'], wish: '' };
  const gift = { days: 3, meet_days: ['mon'], places: [], note: '' } as const;
  const item = itemOf({ ...full, swap, gift, way: 'gift', promise: true });
  expect(item).toMatchObject({ title: 'Navy wool blazer', swap: null, gift, brand: null });
  expect(item.photos).toEqual([
    { id: 'p1', part: 'front' },
    { id: 'p2', part: 'back' },
  ]);
  expect(itemOf({ ...full, way: 'swap', swap, gift })).toMatchObject({ swap, gift: null });
});

test('not sure is an honest answer, and measurements become numbers', () => {
  const item = itemOf({
    ...full,
    material: 'Not sure',
    brandAnswer: 'No brand',
    brand: 'Old words',
    measurements: { width: '20', length: '28.5', sleeve: '' },
  });
  expect(item).toMatchObject({
    material: null,
    brand: null,
    measurements: { width: 20, length: 28.5 },
  });
});

test('a published item opens in the same form', () => {
  const item: OwnItem = {
    ...itemOf({ ...full, way: 'gift' }),
    lend: null,
    id: 'item-1',
    ways: ['gift'],
    price: null,
    state: 'active',
    saved: false,
    offer_id: null,
    offers: 0,
    exchange_id: null,
    is_mine: true,
    published_at: '2027-01-01T00:00:00Z',
    owner: { preferred_name: 'Maya', username: 'maya.wears' },
    swap: null,
    gift: {
      ask_until: '2027-01-04T00:00:00Z',
      days: 3,
      meet_days: ['mon'],
      note: '',
      places: ['Library'],
    },
    place_ids: ['place-1'],
  };
  const draft = draftOf(item, 'key-2', 'ai-2');
  expect(draft).toMatchObject({ itemId: 'item-1', way: 'gift', title: 'Navy wool blazer' });
  expect(draft.gift.places).toEqual(['place-1']);
  expect(missingDetails(draft)).toEqual([]);
});

test('a second look with a better label photo replaces only what was not confirmed', () => {
  const first = applyAi(blankDraft('k', 'a'), ai);
  const checked = { ...first, toCheck: confirmed(first, 'title') };
  const again = applyAi(checked, { ...ai, title: 'Blue coat', size: 'M', material: 'Wool' });
  expect(again).toMatchObject({ title: 'Navy wool blazer', size: 'M', material: 'Wool' });
  expect(again.toCheck).toEqual(['type', 'size', 'color', 'material', 'description']);
});

test('a photo without a name becomes the next missing one', () => {
  expect(nextPart([])).toBe('front');
  expect(nextPart([{ part: 'front', file: 'a' }])).toBe('back');
  expect(nextPart(full.photos)).toBe('more');
});

test('a price is whole cents, and a wrong one is never guessed', () => {
  expect(['25', '25.5', '25,50', '0.01', ' 7 ', '$12'].map(centsOf)).toEqual([
    2500, 2550, 2550, 1, 700, 1200,
  ]);
  expect(['', '0', '1.234', '1,000', 'ten', '-5', '1e3'].map(centsOf)).toEqual(
    Array(7).fill(undefined),
  );
  expect(missingWay({ ...full, way: 'sell' })).toEqual(['a price']);
  expect(missingWay({ ...full, way: 'sell', price: '25' })).toEqual([]);
  const item = itemOf({ ...full, way: 'sell', price: '25.50' });
  expect(item).toMatchObject({ sell: { cents: 2550 }, swap: null, gift: null });
  expect(itemOf({ ...full, way: 'gift', price: '25' }).sell).toBeNull();
});

test('a rental price may be zero, and the value of the item may not', () => {
  const draft = { ...full, way: 'borrow' as const };
  expect(missingWay(draft)).toEqual(['the value of the item', 'a rental price']);
  const loan = { ...draft, value: '30', rental: '0' };
  expect(missingWay(loan)).toEqual([]);
  expect(itemOf(loan)).toMatchObject({
    ...{ lend: { cents: 0, value_cents: 3000, hours: 72 } },
    ...{ sell: null, swap: null, gift: null },
  });
  expect(missingWay({ ...loan, value: '0' })).toEqual(['the value of the item']);
  expect(itemOf({ ...loan, way: 'swap' }).lend).toBeNull();
});

test('an item to lend opens again with its amounts and its blocked days', () => {
  const item = {
    ...itemOf({ ...full, way: 'borrow', value: '30', rental: '4' }),
    ways: ['borrow'],
    price: { item_cents: 400, fee_cents: 300, total_cents: 700 },
    lend: { value_cents: 3000, hours: 48, taken_days: [], blocked_days: ['2027-04-20'] },
  } as unknown as OwnItem;
  expect(draftOf(item, 'k', 'a')).toMatchObject({
    ...{ way: 'borrow', price: '', value: '30.00', rental: '4.00' },
    ...{ hours: 48, blockedDays: ['2027-04-20'] },
  });
});
