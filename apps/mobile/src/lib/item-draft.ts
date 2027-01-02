import type { AiDraft, Gift, NewItem, OwnItem, PhotoPart, Swap, Way } from './backend';

/** A photo on this phone (`file`), on our server (`id`), or both. */
export type DraftPhoto = { readonly part: PhotoPart; readonly file?: string; readonly id?: string };
export type AiField = keyof AiDraft;
export type Measured = 'width' | 'length' | 'sleeve';
export type BrandAnswer = '' | 'I know the brand' | 'No brand' | 'Not sure';

/** A listing that is not published yet, as the student fills it in. Empty text means no answer. */
export type ItemDraft = {
  /** Sent with the publish request, so two taps publish one item. */
  readonly key: string;
  /** Sent with the AI request. New photos need a new one. */
  readonly aiKey: string;
  /** Set when a published item is changed. */
  readonly itemId?: string;
  readonly photos: readonly DraftPhoto[];
  /** The photos wait for AI. */
  readonly wantsAi: boolean;
  readonly usedAi: boolean;
  /** Fields that AI filled in and the student did not look at yet. */
  readonly toCheck: readonly AiField[];
  readonly aiSize: string;
  readonly title: string;
  readonly type: string;
  readonly size: string;
  readonly sizeIsEstimate: boolean;
  readonly measurements: { readonly [side in Measured]: string };
  readonly color: string;
  readonly material: string;
  readonly brandAnswer: BrandAnswer;
  readonly brand: string;
  readonly description: string;
  readonly condition: string;
  readonly way?: Way;
  /** As the seller typed it, such as "25" or "25.50". */
  readonly price: string;
  /** Only to lend: what the item is worth, what the lender receives, and the longest loan. */
  readonly value: string;
  readonly rental: string;
  readonly hours: number;
  readonly blockedDays: readonly string[];
  readonly swap: Swap;
  readonly gift: Gift;
  readonly promise: boolean;
};

export const notSure = 'Not sure';
export const minPhotos = 2;
export const maxPhotos = 8;

export const blankDraft = (key: string, aiKey: string): ItemDraft => ({
  key,
  aiKey,
  photos: [],
  wantsAi: false,
  usedAi: false,
  toCheck: [],
  aiSize: '',
  title: '',
  type: '',
  size: '',
  sizeIsEstimate: false,
  measurements: { width: '', length: '', sleeve: '' },
  color: '',
  material: '',
  brandAnswer: '',
  brand: '',
  description: '',
  condition: '',
  price: '',
  value: '',
  rental: '',
  hours: 72,
  blockedDays: [],
  swap: { kinds: [], sizes: [], wish: '' },
  gift: { days: 3, meet_days: [], places: [], note: '' },
  promise: false,
});

export const hasContent = ({ photos, title, description }: ItemDraft) =>
  photos.length > 0 || title.trim() !== '' || description.trim() !== '';

/** Where a saved draft continues. Photos that wait for AI go there first. */
export const placeOf = ({ wantsAi, photos }: ItemDraft) =>
  wantsAi && photos.length > 0 ? '/new-item/photos' : '/new-item/details';

/** What the first page still needs, in words that fit after "Please add". */
export function missingDetails(draft: ItemDraft): string[] {
  const needed: [boolean, string][] = [
    [draft.photos.length >= minPhotos, 'two photos'],
    [draft.title.trim() !== '', 'a title'],
    [draft.type !== '', 'the type'],
    [draft.size.trim() !== '' && !draft.toCheck.includes('size'), 'the size'],
    [draft.color !== '', 'the color'],
    [draft.condition !== '', 'the condition'],
  ];
  return needed.filter(([done]) => !done).map(([, words]) => words);
}

/** Whole cents, or nothing when the words could mean two amounts. Zero is an answer here. */
export function amountOf(text: string): number | undefined {
  const parts = /^\$?(\d{1,5})(?:[.,](\d{1,2}))?$/.exec(text.trim());
  return parts ? Number(parts[1]) * 100 + Number((parts[2] ?? '').padEnd(2, '0')) : undefined;
}
/** The same for an amount that must be more than zero. */
export const centsOf = (text: string) => amountOf(text) || undefined;

export function missingWay(draft: ItemDraft): string[] {
  const { way, price, value, rental, swap, gift } = draft;
  const needs: Record<Way, [boolean, string][]> = {
    sell: [[centsOf(price) !== undefined, 'a price']],
    swap: [
      [swap.kinds.length > 0, 'a kind of item'],
      [swap.sizes.length > 0, 'a size'],
    ],
    borrow: [
      [centsOf(value) !== undefined, 'the value of the item'],
      [amountOf(rental) !== undefined, 'a rental price'],
    ],
    gift: [[gift.meet_days.length > 0, 'a day']],
  };
  const needed = needs[way ?? 'gift'];
  return needed.filter(([done]) => !done).map(([, words]) => words);
}

/** AI fills only fields that the student did not touch. Each one waits for a look. */
export function applyAi(draft: ItemDraft, ai: AiDraft): ItemDraft {
  const order: AiField[] = ['title', 'type', 'size', 'color', 'material', 'brand', 'description'];
  const isOpen = (field: AiField) => draft[field] === '' || draft.toCheck.includes(field);
  const filled = order.filter((field) => ai[field] !== null && isOpen(field));
  return {
    ...draft,
    ...Object.fromEntries(filled.map((field) => [field, ai[field]])),
    ...(filled.includes('brand') && { brandAnswer: 'I know the brand' }),
    wantsAi: false,
    usedAi: true,
    aiSize: ai.size ?? '',
    toCheck: order.filter((field) => filled.includes(field) || draft.toCheck.includes(field)),
  };
}

/** The student looked at a field, so its edge becomes solid. */
export const confirmed = (draft: ItemDraft, field: AiField) =>
  draft.toCheck.filter((other) => other !== field);

/** The part that the next photo shows, when the student did not say it. */
export function nextPart(photos: readonly DraftPhoto[]): PhotoPart {
  const has = (part: PhotoPart) => photos.some((photo) => photo.part === part);
  return has('front') ? (has('back') ? 'more' : 'back') : 'front';
}

const numberOf = (text: string) => {
  const value = Number(text.replace(',', '.'));
  return text.trim() !== '' && value > 0 ? value : undefined;
};

export function measured({ measurements }: Pick<ItemDraft, 'measurements'>) {
  const entries = Object.entries(measurements).map(([side, text]) => [side, numberOf(text)]);
  return Object.fromEntries(
    entries.filter(([, value]) => value !== undefined),
  ) as NewItem['measurements'];
}

const sellOf = ({ way, price }: ItemDraft): NewItem['sell'] => {
  const cents = centsOf(price);
  return way === 'sell' && cents !== undefined ? { cents } : null;
};
const lendOf = ({ way, value, rental, hours }: ItemDraft): NewItem['lend'] => {
  const cents = amountOf(rental);
  const value_cents = centsOf(value);
  if (way !== 'borrow' || cents === undefined || value_cents === undefined) return null;
  return { cents, value_cents, hours };
};
/** The draft in the form that the backend checks. */
export const itemOf = (draft: ItemDraft): NewItem => ({
  title: draft.title.trim(),
  type: draft.type,
  size: draft.size.trim(),
  size_is_estimate: draft.sizeIsEstimate,
  measurements: measured(draft),
  color: draft.color,
  material: draft.material === notSure || draft.material === '' ? null : draft.material,
  brand: draft.brandAnswer === 'I know the brand' ? draft.brand.trim() || null : null,
  description: draft.description.trim(),
  condition: draft.condition,
  photos: draft.photos.flatMap(({ id, part }) => (id ? [{ id, part }] : [])),
  sell: sellOf(draft),
  swap: draft.way === 'swap' ? draft.swap : null,
  gift: draft.way === 'gift' ? draft.gift : null,
  lend: lendOf(draft),
  is_mine_and_genuine: draft.promise,
});

const typed = (cents: number) => (cents / 100).toFixed(2);
/** A published item, ready to be changed. */
export function draftOf(item: OwnItem, key: string, aiKey: string): ItemDraft {
  const blank = blankDraft(key, aiKey);
  const { width = '', length = '', sleeve = '' } = item.measurements;
  return {
    ...blank,
    itemId: item.id,
    photos: item.photos,
    title: item.title,
    type: item.type,
    size: item.size,
    sizeIsEstimate: item.size_is_estimate,
    measurements: { width: String(width), length: String(length), sleeve: String(sleeve) },
    color: item.color,
    material: item.material ?? notSure,
    brandAnswer: item.brand ? 'I know the brand' : notSure,
    brand: item.brand ?? '',
    description: item.description,
    condition: item.condition,
    way: item.ways[0],
    ...(item.lend
      ? {
          value: typed(item.lend.value_cents),
          rental: typed(item.price?.item_cents ?? 0),
          hours: item.lend.hours,
          blockedDays: item.lend.blocked_days ?? [],
        }
      : { price: item.price ? typed(item.price.item_cents) : '' }),
    swap: item.swap ?? blank.swap,
    gift: item.gift
      ? {
          days: item.gift.days ?? blank.gift.days,
          meet_days: item.gift.meet_days ?? [],
          places: item.place_ids ?? [],
          note: item.gift.note ?? '',
        }
      : blank.gift,
    // The owner promised it before the item was published.
    promise: true,
  };
}
