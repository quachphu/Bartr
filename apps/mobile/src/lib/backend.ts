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
