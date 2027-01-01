import { FunctionsHttpError } from '@supabase/supabase-js';

import { supabase } from './supabase';

export type Campus = {
  readonly name: string;
  readonly is_open: boolean;
  readonly email_endings: readonly string[];
};
export type PriceRule = { readonly percent_hundredths: number; readonly fixed_cents: number };
export type Start = {
  readonly switches: {
    readonly paid_deals: boolean;
    readonly borrowing: boolean;
    readonly new_sellers: boolean;
    readonly ai_drafts: boolean;
  };
  readonly prices: { readonly purchase?: PriceRule; readonly loan?: PriceRule } | null;
  readonly policies: {
    readonly terms: string;
    readonly guidelines: string;
    readonly privacy: string;
  } | null;
  readonly campuses: readonly Campus[];
};
export type Member = {
  readonly state: 'promises' | 'active';
  readonly preferred_name: string;
  readonly username: string;
  readonly campus: string;
  readonly news: boolean;
  /** Null until the student answered. */
  readonly ai_allowed: boolean | null;
};
export type Me = { readonly state: 'new' } | Member;
export type JoinDetails = {
  readonly over_18: boolean;
  readonly first_name: string;
  readonly last_name: string;
  readonly preferred_name: string;
  readonly username: string;
  readonly terms: string;
  readonly guidelines: string;
  readonly privacy: string;
  readonly news: boolean;
};
export type CampusPlace = {
  readonly id: string;
  readonly name: string;
  readonly note: string;
  readonly area: string;
};
export type SizeGroup =
  | 'tops'
  | 'us_women'
  | 'chest'
  | 'waist'
  | 'length'
  | 'shoe_system'
  | 'shoes'
  | 'shoe_width'
  | 'collar'
  | 'sleeve';
export type Sizes = { readonly [group in SizeGroup]?: readonly string[] };
export type Measurements = {
  readonly unit?: 'in' | 'cm';
  readonly chest?: number;
  readonly waist?: number;
  readonly hips?: number;
  readonly inside_leg?: number;
};
export type ChoiceKind = 'sections' | 'fit' | 'styles' | 'colors' | 'occasions' | 'goals';
export type Answers = { readonly [kind in ChoiceKind]: readonly string[] } & {
  readonly sizes: Sizes;
  readonly measurements: Measurements;
  readonly free_times: readonly string[];
  readonly places: readonly string[];
  readonly show_photo: boolean;
  readonly show_style: boolean;
  readonly show_items: boolean;
  readonly use_saved_items: boolean;
};
export type Preferences = Answers & {
  readonly choices: { readonly [kind in ChoiceKind]: readonly string[] };
};

export type Way = 'swap' | 'gift';
export type PhotoPart = 'front' | 'back' | 'label' | 'damage' | 'more';
export type ItemPhoto = { readonly id: string; readonly part: PhotoPart };
export type ItemMeasurements = {
  readonly width?: number;
  readonly length?: number;
  readonly sleeve?: number;
};
export type Swap = {
  readonly kinds: readonly string[];
  readonly sizes: readonly string[];
  readonly wish: string;
};
export type Gift = {
  readonly days: number;
  readonly meet_days: readonly string[];
  readonly places: readonly string[];
  readonly note: string;
};
type ItemDetails = {
  readonly title: string;
  readonly type: string;
  readonly size: string;
  readonly size_is_estimate: boolean;
  readonly measurements: ItemMeasurements;
  readonly color: string;
  readonly material: string | null;
  readonly brand: string | null;
  readonly description: string;
  readonly condition: string;
  readonly photos: readonly ItemPhoto[];
};
/** What the phone sends to publish. */
export type NewItem = ItemDetails & {
  readonly swap: Swap | null;
  readonly gift: Gift | null;
  readonly is_mine_and_genuine: boolean;
};
/** What everybody sees. A guest gets no owner, no days and no places. */
export type Item = ItemDetails & {
  readonly id: string;
  readonly ways: readonly Way[];
  readonly state: 'active' | 'paused';
  readonly is_mine: boolean;
  readonly published_at: string;
  readonly owner: { readonly preferred_name: string; readonly username: string } | null;
  readonly swap: Swap | null;
  readonly gift: ({ readonly ask_until: string } & Partial<Gift>) | null;
  readonly place_ids: readonly string[] | null;
};
export type OwnItem = Item;
type ItemLine = {
  readonly id: string;
  readonly title: string;
  readonly size: string;
  readonly size_is_estimate: boolean;
  readonly ways: readonly Way[];
  readonly photo: string;
};
export type FeedItem = ItemLine;
export type Feed = { readonly items: readonly FeedItem[]; readonly next: string | null };
export type MyItem = ItemLine & {
  readonly state: 'active' | 'paused';
  readonly ask_until: string | null;
  readonly published_at: string;
};
export type ItemChoices = {
  readonly [
    kind in 'types' | 'colors' | 'materials' | 'conditions' | 'swap_kinds' | 'swap_sizes'
  ]: readonly string[];
};
export type AiDraft = {
  readonly [field in 'title' | 'type' | 'color' | 'description' | 'size' | 'brand' | 'material']:
    string | null;
};
export type RemoveReason = 'keep' | 'outside' | 'mistake' | 'no_offers';

/** What went wrong, as one short word that the app can explain. Never technical text. */
export class BackendError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = 'BackendError';
  }
}

/** The word behind any problem, also one that did not come from the backend. */
export const codeOf = (problem: unknown) =>
  problem instanceof BackendError ? problem.code : 'unknown';

function shortCode(status: number, message: string): string {
  if (status === 401) return 'signed_out';
  if (status === 0 || /network|fetch|internet/i.test(message)) return 'offline';
  return status < 500 && /^[a-z][a-z0-9_]*$/.test(message) ? message : 'unknown';
}

async function call<Answer>(name: string, values?: Record<string, unknown>): Promise<Answer> {
  const { data, error, status } = await supabase.rpc(name, values);
  if (error) throw new BackendError(shortCode(status, error.message));
  return data as Answer;
}

export const getStart = () => call<Start>('start_v1');
export const getMe = () => call<Me>('me_v1');
export const getUsernameState = (username: string) =>
  call<'available' | 'taken' | 'invalid'>('username_state_v1', { p_username: username });
export const getUsernameIdeas = (name: string) =>
  call<string[]>('username_ideas_v1', { p_name: name });
export const join = (details: JoinDetails) => call<Me>('join_v1', { p_details: details });
export const acceptPromises = () => call<Me>('accept_promises_v1');
export const getCampusPlaces = () => call<CampusPlace[]>('campus_places_v1');
export const getPreferences = () => call<Preferences>('preferences_v1');
export const savePreferences = (changes: Partial<Answers>) =>
  call<Preferences>('save_preferences_v1', { p_changes: changes });

export const allowAi = (allowed: boolean) => call<Me>('allow_ai_v1', { p_allowed: allowed });
export const getItemChoices = () => call<ItemChoices>('item_choices_v1');
export const getFeed = (way: Way | null, after: string | null) =>
  call<Feed>('feed_v1', { p_way: way, p_after: after });
export const getItem = (id: string) => call<Item>('item_v1', { p_item_id: id });
export const getMyItems = () => call<MyItem[]>('my_items_v1');
export const publishItem = (key: string, item: NewItem) =>
  call<{ id: string }>('publish_item_v1', { p_key: key, p_item: item });
export const changeItem = (id: string, item: NewItem) =>
  call<{ id: string }>('change_item_v1', { p_item_id: id, p_item: item });
export const pauseItem = (id: string, paused: boolean) =>
  call('pause_item_v1', { p_item_id: id, p_paused: paused });
export const removeItem = (id: string, why: RemoveReason) =>
  call('remove_item_v1', { p_item_id: id, p_why: why });

/** Our own server functions, for work with files and AI. They answer with the same short words. */
async function callServer<Answer>(name: string, body: ArrayBuffer | object): Promise<Answer> {
  const { data, error } = await supabase.functions.invoke<Answer>(name, { body });
  if (error instanceof FunctionsHttpError) {
    const response = error.context as Response;
    const answer = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new BackendError(shortCode(response.status === 401 ? 401 : 400, answer?.error ?? ''));
  }
  // Without an answer of our server, the connection is the problem.
  if (error || data === null) throw new BackendError('offline');
  return data;
}

export const sendPhoto = (bytes: ArrayBuffer) =>
  callServer<{ id: string }>('listing-photos', bytes);
export const askForDraft = async (key: string, photos: { [part: string]: string }) =>
  (await callServer<{ draft: AiDraft }>('listing-draft', { key, photos })).draft;
export const photoUrl = (id: string) =>
  supabase.storage.from('listing-photos').getPublicUrl(`${id}.jpg`).data.publicUrl;
