import { FunctionsHttpError } from '@supabase/supabase-js';

import { supabase } from './supabase';

export type Campus = {
  readonly name: string;
  readonly is_open: boolean;
  readonly email_endings: readonly string[];
};
export type PriceRule = { readonly percent_hundredths: number; readonly fixed_cents: number };
type AppRule = { readonly oldest: string; readonly store_url: string | null };
export type Start = {
  /** The oldest version that may still be used. */
  readonly apps: { readonly ios: AppRule; readonly android: AppRule };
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
  /** Why our team paused the account. The student finishes what is open and starts nothing new. */
  readonly paused_why: string | null;
  /** Documents that changed after the last "I agree". */
  readonly new_policies: readonly NewPolicy[];
};
export type NewPolicy = {
  readonly document: 'terms' | 'guidelines' | 'privacy';
  readonly version: string;
  /** A day, such as "2027-05-15". */
  readonly valid_from: string | null;
  readonly changes: readonly { readonly title: string; readonly text: string }[];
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

export type Way = 'sell' | 'swap' | 'borrow' | 'gift';
/** What an offer and its exchange are about. */
export type DealKind = 'sale' | 'swap' | 'gift' | 'loan';
/** The seller receives the item part. Only the backend adds the fee. */
export type Price = {
  readonly item_cents: number;
  readonly fee_cents: number;
  readonly total_cents: number;
};
/**
 * `held`: the bank keeps the amount. `taking`: the code was right, and Stripe completes the payment.
 * `ended`: the hold stopped before the meetup, so the buyer confirms again.
 */
export type Payment = Price & {
  readonly state: 'waiting' | 'held' | 'taking' | 'charged' | 'releasing' | 'released' | 'ended';
  readonly pay_until: string;
  /** True for the buyer. */
  readonly is_mine: boolean;
};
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
/** What the lender asks for. The value is also the card hold, and the most that a borrower can pay. */
export type Lend = { readonly cents: number; readonly value_cents: number; readonly hours: number };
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
  readonly sell: { readonly cents: number } | null;
  readonly swap: Swap | null;
  readonly gift: Gift | null;
  readonly lend: Lend | null;
  readonly is_mine_and_genuine: boolean;
};
/** What everybody sees. A guest gets no owner, no days and no places. */
export type Item = ItemDetails & {
  readonly id: string;
  readonly ways: readonly Way[];
  readonly price: Price | null;
  readonly state: ItemState;
  readonly is_mine: boolean;
  readonly saved: boolean;
  /** My open offer or request for this item. */
  readonly offer_id: string | null;
  /** How many students wait for an answer. Zero on the item of somebody else. */
  readonly offers: number;
  readonly exchange_id: string | null;
  readonly published_at: string;
  readonly owner: { readonly preferred_name: string; readonly username: string } | null;
  readonly swap: Swap | null;
  readonly gift: ({ readonly ask_until: string } & Partial<Gift>) | null;
  readonly place_ids: readonly string[] | null;
  readonly lend: {
    readonly value_cents: number;
    /** The longest loan: 24, 48 or 72. */
    readonly hours: number;
    /** Days when nobody can borrow it. A guest does not see them. */
    readonly taken_days?: readonly string[];
    /** Only for the lender: the days that they blocked. */
    readonly blocked_days?: readonly string[];
  } | null;
};
export type OwnItem = Item;
type ItemLine = {
  readonly id: string;
  readonly title: string;
  readonly size: string;
  readonly size_is_estimate: boolean;
  readonly ways: readonly Way[];
  readonly price: Price | null;
  /** Only when it can be borrowed. */
  readonly lend_hours: number | null;
  readonly photo: string;
};
/** Reserved: promised to one student. Exchanged: it has a new owner. */
/** `held`: our team looks at it. `waiting`: for sale, and Stripe needs something from the seller first. */
export type ItemState = 'active' | 'paused' | 'reserved' | 'exchanged' | 'held' | 'waiting';
export type FeedItem = ItemLine & { readonly saved: boolean };
/** `count` is every item that fits. It stops at 101. */
export type Feed = {
  readonly items: readonly FeedItem[];
  readonly next: string | null;
  readonly count: number;
};
export type Filters = {
  readonly words?: string;
  readonly types?: readonly string[];
  readonly sizes?: readonly string[];
  readonly ways?: readonly Way[];
  readonly conditions?: readonly string[];
  readonly my_sizes?: boolean;
  readonly sort?: 'newest' | 'my_sizes';
};
export type SavedItem = FeedItem & { readonly is_gone: boolean };
export type SavedSearch = {
  readonly id: string;
  readonly filters: Filters;
  readonly informs: boolean;
  /** Since the student looked the last time. It stops at 10. */
  readonly new_items: number;
};
export type NoticeKind =
  | 'search_match'
  | 'swap_offer'
  | 'buy_offer'
  | 'sale_accepted'
  | 'payment_held'
  | 'payment_needed'
  | 'gift_request'
  | 'offer_accepted'
  | 'offer_declined'
  | 'not_chosen'
  | 'item_gone'
  | 'item_changed'
  | 'plan_new'
  | 'plan_agreed'
  | 'late'
  | 'arrived'
  | 'missed'
  | 'exchange_ended'
  | 'exchange_done'
  | 'problem_new'
  | 'problem_answered'
  | 'case_decided'
  | 'item_held'
  | 'account_paused'
  | 'earnings_ready'
  | 'earnings_action_needed'
  | 'earnings_paused'
  | 'earnings_not_available'
  | 'withdrawal_paid'
  | 'withdrawal_returned'
  | 'bank_changed'
  | 'money_waiting'
  | 'refund_started'
  | 'refund_returned'
  | 'part_taken'
  | 'dispute_new'
  | 'dispute_won'
  | 'loan_request'
  | 'loan_days'
  | 'loan_started'
  | 'return_soon'
  | 'loan_overdue'
  | 'item_returned'
  | 'loan_inspect'
  | 'loan_done'
  | 'damage_reported'
  | 'loan_broken'
  | 'loan_lost'
  | 'loan_missing'
  | 'loan_decided'
  | 'review_asked'
  | 'new_hold'
  | 'hold_ended'
  | 'charge_planned'
  | 'amount_open'
  | 'amount_paid';
export type Notice = {
  readonly id: string;
  readonly kind: NoticeKind;
  readonly about: {
    readonly item_id?: string;
    readonly offer_id?: string;
    readonly exchange_id?: string;
    readonly case_id?: string;
    readonly withdrawal_id?: string;
    readonly refund_id?: string;
    readonly part_id?: string;
    readonly payment_id?: string;
    readonly minutes?: number;
  };
  /** The preferred name of the other student. */
  readonly name: string | null;
  readonly created_at: string;
  readonly is_new: boolean;
  readonly title: string | null;
  readonly photo: string | null;
};
export type Person = {
  readonly preferred_name: string;
  /** Empty after the account was deleted. */
  readonly username: string | null;
  /** How many exchanges this student finished. */
  readonly exchanges: number;
  /** The average with one decimal, such as "4.8". Null without a visible review. */
  readonly rating: string | null;
};
/** An item in an offer or an exchange. */
export type ItemCard = {
  readonly id: string;
  readonly title: string;
  readonly size: string;
  readonly size_is_estimate: boolean;
  readonly condition: string;
  readonly photo: string | null;
};
type Days = { readonly first_day: string; readonly last_day: string };
export type LoanRequest = Days & {
  readonly value_cents: number;
  /** Other days that the lender suggests. */
  readonly idea: Days | null;
  /** How often this student borrowed before, and how often the return was late. */
  readonly borrowed: number;
  readonly late: number;
};
export type Offer = {
  readonly id: string;
  readonly kind: DealKind;
  /** Only when it is a sale or a loan. */
  readonly price: Price | null;
  readonly loan: LoanRequest | null;
  readonly state:
    'waiting' | 'accepted' | 'declined' | 'withdrawn' | 'too_late' | 'not_chosen' | 'item_gone';
  /** True for the student who asked. */
  readonly is_mine: boolean;
  readonly other: Person;
  readonly item: ItemCard;
  readonly gives: readonly ItemCard[];
  readonly message: string;
  readonly meet_days: readonly string[];
  readonly created_at: string;
  readonly answer_by: string | null;
  readonly exchange_id: string | null;
};
export type Plan = {
  readonly id: string;
  readonly starts_at: string;
  readonly note: string;
  readonly is_mine: boolean;
  readonly place: { readonly id: string; readonly name: string; readonly note: string };
};
export const reviewTags = ['On time', 'As described', 'Friendly', 'Clean'] as const;
export type Review = {
  readonly stars: number;
  readonly tags: readonly string[];
  readonly comment: string;
};
export type Message = {
  readonly id: string;
  readonly is_mine: boolean;
  readonly body: string;
  readonly sent_at: string;
};
export type Chat = {
  readonly id: string;
  readonly is_owner: boolean;
  readonly other: Person;
  readonly item: ItemCard & {
    readonly state: ItemState | 'removed';
    readonly ways: readonly Way[];
    readonly price: Price | null;
  };
  readonly exchange_id: string | null;
  /** False after a block. Nobody is told who did it. */
  readonly can_write: boolean;
  readonly messages: readonly Message[];
};
export type ChatLine = Pick<Chat, 'id' | 'other'> & {
  readonly item: ItemCard;
  readonly last: Message;
  readonly unread: number;
};
type ExchangePerson = {
  /** How the other student recognizes this one. */
  readonly sign: string;
  readonly arrived_at: string | null;
  readonly late_minutes: number | null;
  readonly missed: boolean;
  readonly checked_at: string | null;
  readonly photos_ok: boolean;
  readonly photos_ok_at: string | null;
};
export type Loan = Days & {
  /** `reported`: damage. `missing`: lost, stolen or much too late. */
  readonly state:
    'planned' | 'borrowed' | 'returned' | 'reported' | 'missing' | 'complete' | 'cancelled';
  readonly is_overdue: boolean;
  readonly return_by: string;
  readonly value_cents: number;
  readonly rental_cents: number;
  readonly fee_cents: number;
  readonly total_cents: number;
  readonly picked_up_at: string | null;
  readonly returned_at: string | null;
  readonly inspect_until: string | null;
  /** The lender chose to look at the item at home. */
  readonly inspects: boolean;
  readonly lender_was_absent: boolean;
  readonly hold: {
    readonly state: Payment['state'];
    readonly cents: number;
    /** When the bank ends the hold. */
    readonly until: string | null;
    readonly asks_new: boolean;
  } | null;
  readonly case: Case | null;
  readonly decision: {
    readonly cents: number;
    readonly words: string;
    /** Both wanted the same amount, so nobody had to decide. */
    readonly by_both: boolean;
    readonly decided_at: string;
    readonly review_until: string;
    readonly asked: boolean;
    readonly can_ask: boolean;
    /** Somebody asked for a second look. */
    readonly is_open: boolean;
  } | null;
  /** An amount that was decided after the card hold had ended. `open`: the card refused it twice. */
  readonly charge: {
    readonly state: 'waiting' | 'open' | 'charged';
    readonly cents: number;
    readonly at: string;
    readonly refusals: number;
  } | null;
};
export type DamageKind = 'stain' | 'small_damage' | 'serious_damage' | 'broken' | 'lost' | 'stolen';
export type Exchange = {
  readonly id: string;
  readonly number: number;
  readonly kind: DealKind;
  /** In a loan: the rental price and the service fee, from the pickup on. */
  readonly payment: Payment | null;
  readonly loan: Loan | null;
  readonly state: 'open' | 'done' | 'cancelled';
  /** True for the student whose item was wanted first. */
  readonly is_owner: boolean;
  readonly other: Person;
  readonly gives: readonly ItemCard[];
  readonly receives: readonly ItemCard[];
  /** The item that both talk about. */
  readonly item_id: string | null;
  readonly review: { readonly mine: Review | null; readonly can_write: boolean };
  readonly created_at: string;
  readonly meet_before: string;
  readonly ended_at: string | null;
  readonly plan: Plan | null;
  /** A suggestion that waits for the other student. */
  readonly idea: Plan | null;
  readonly changes_left: number;
  /** Only after this student arrived. */
  readonly may_leave_at: string | null;
  /** The short name of the campus, for a search on a map. */
  readonly campus: string;
  readonly police_phone: string | null;
  readonly me: ExchangePerson;
  /** Empty after the other account was deleted. */
  readonly them: ExchangePerson | null;
  readonly end: {
    readonly kind:
      | 'cancelled'
      | 'not_as_described'
      | 'unsafe'
      | 'blocked'
      | 'too_late'
      | 'not_paid'
      | 'seller_paused'
      | 'ended';
    readonly by_me: boolean;
    readonly message: string | null;
  } | null;
};
export type MyExchanges = {
  readonly offers: readonly Offer[];
  readonly exchanges: readonly Exchange[];
};
export type PlanChoices = {
  readonly places: readonly { readonly id: string; readonly name: string; readonly note: string }[];
  readonly my_times: readonly string[];
  readonly both_times: readonly string[];
  readonly gift_days: readonly string[] | null;
};
export type ExchangePhoto = {
  readonly id: string;
  readonly item_id: string | null;
  readonly is_mine: boolean;
  readonly taken_at: string;
  /** In a loan: taken when the item came back. */
  readonly at_return?: boolean;
  /** Works for a few minutes. */
  readonly url: string;
};
export type CancelReason =
  | 'keep'
  | 'damaged'
  | 'cannot_meet'
  | 'not_needed'
  | 'found_other'
  | 'other_student'
  | 'other'
  | 'unsafe'
  | 'wrong_size'
  | 'hidden_damage'
  | 'a_copy'
  | 'not_the_item';
/** What one student may know about another one. */
export type Student = {
  readonly username: string;
  readonly preferred_name: string;
  readonly about: string;
  readonly joined_at: string;
  readonly is_me: boolean;
  readonly is_blocked: boolean;
  readonly styles: readonly string[];
  readonly items: readonly FeedItem[];
  readonly exchanges: number;
  readonly rating: string | null;
  readonly review_count: number;
  readonly reviews: readonly (Review & {
    readonly id: string;
    readonly name: string;
    readonly written_at: string;
  })[];
};
export type Account = {
  readonly first_name: string;
  readonly last_name: string;
  readonly preferred_name: string;
  readonly username: string;
  readonly about: string;
  readonly email: string;
  readonly campus: string;
  readonly email_confirmed_at: string;
  readonly joined_at: string;
  readonly said_over_18_at: string;
  readonly news: boolean;
  readonly ai_allowed: boolean | null;
  readonly ai_answered_at: string | null;
  readonly agreements: readonly {
    readonly document: 'terms' | 'guidelines' | 'privacy';
    readonly version: string;
    readonly agreed_at: string;
  }[];
};
export type AccountChanges = Partial<
  Pick<Account, 'first_name' | 'last_name' | 'preferred_name' | 'username' | 'news' | 'about'>
>;
export type Forgettable = 'saved_searches' | 'sizes' | 'style' | 'times';
export type ReportReason = 'stolen' | 'pay_outside' | 'disrespectful' | 'not_allowed';
export type ProblemReason = 'not_as_described' | 'no_show' | 'damaged' | 'unsafe' | 'other';
export type QuestionKind = 'help' | 'data' | 'review';
/** Something that a person of our team reads. */
export type Case = {
  readonly id: string;
  /** Such as "P-1001". */
  readonly number: string;
  readonly kind: 'report' | 'problem' | 'loan' | 'image' | QuestionKind;
  readonly reason: string;
  readonly words: string;
  readonly is_mine: boolean;
  readonly state: 'open' | 'closed';
  readonly created_at: string;
  readonly exchange_id: string | null;
  readonly item: ItemCard | null;
  /** The other student of an exchange. */
  readonly other: Person | null;
  /** False when the other student does not know about it. */
  readonly asks_other: boolean;
  readonly answer_by: string;
  readonly can_answer: boolean;
  readonly answer: string | null;
  readonly agrees: boolean | null;
  readonly answered_at: string | null;
  readonly closed_at: string | null;
  readonly took_action: boolean | null;
  readonly outcome: string | null;
  /** What the lender asks for. Empty when our team should decide. */
  readonly asked_cents: number | null;
};
export type Reported = { item_id: string } | { username: string } | { chat_id: string };
export type ImageRequest = {
  where: string;
  contact: string;
  mayBeMinor: boolean;
  signature: string;
  isTrue: boolean;
};
export type BlockedStudent = {
  readonly username: string;
  readonly preferred_name: string;
  readonly blocked_at: string;
};
export type MyItem = ItemLine & {
  readonly state: ItemState;
  /** How many students wait for an answer. */
  readonly offers: number;
  readonly exchange_id: string | null;
  readonly exchanged_at: string | null;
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
/** Exactly the versions that were on the screen. */
export const agreeToPolicies = (policies: readonly NewPolicy[]) =>
  call<Me>('agree_policies_v1', {
    p_versions: Object.fromEntries(policies.map(({ document, version }) => [document, version])),
  });
export const getCampusPlaces = () => call<CampusPlace[]>('campus_places_v1');
export const getPreferences = () => call<Preferences>('preferences_v1');
export const savePreferences = (changes: Partial<Answers>) =>
  call<Preferences>('save_preferences_v1', { p_changes: changes });

export const allowAi = (allowed: boolean) => call<Me>('allow_ai_v1', { p_allowed: allowed });
export const getItemChoices = () => call<ItemChoices>('item_choices_v1');
export const getFeed = (filters: Filters, after: string | null) =>
  call<Feed>('feed_v2', { p_filters: filters, p_after: after });
export const saveItem = (id: string, saved: boolean) =>
  call('save_item_v1', { p_item_id: id, p_saved: saved });
export const getSavedItems = () => call<SavedItem[]>('saved_items_v1');
export const hideItem = (id: string) => call('hide_item_v1', { p_item_id: id, p_hidden: true });
export const getSearches = () => call<SavedSearch[]>('my_searches_v1');
export const saveSearch = (filters: Filters) =>
  call<SavedSearch[]>('save_search_v1', { p_filters: filters });
export const changeSearch = (id: string, change: 'inform' | 'silent' | 'seen' | 'removed') =>
  call<SavedSearch[]>('change_search_v1', { p_search_id: id, p_change: change });
export const getNotices = () => call<Notice[]>('notices_v1');
export const readNotices = () => call('notices_read_v1');
export const getStudent = (username: string) =>
  call<Student>('student_v1', { p_username: username });
export const blockStudent = (username: string, blocked: boolean) =>
  call('block_student_v1', { p_username: username, p_blocked: blocked });
export const getBlockedStudents = () => call<BlockedStudent[]>('blocked_students_v1');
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

type Id = { readonly id: string };
export const offerSwap = (key: string, item: string, give: readonly string[], message: string) =>
  call<Id>('offer_swap_v1', { p_key: key, p_item_id: item, p_give: give, p_message: message });
/** The total is what the student saw. The backend refuses it when the price is different now. */
export const offerToBuy = (key: string, item: string, totalCents: number, message: string) =>
  call<Id>('offer_to_buy_v1', {
    p_key: key,
    p_item_id: item,
    p_total_cents: totalCents,
    p_message: message,
  });
/** Why this student cannot borrow now, and the days that the calendar may show. */
export type BorrowChoices = {
  /** One of the words of problem-words.ts. */
  readonly stop: string | null;
  /** The loan that has to end first. */
  readonly exchange_id: string | null;
  readonly item: ItemCard | null;
  readonly return_by: string | null;
  readonly first_day: string;
  readonly last_day: string;
  /** The item comes back until this hour of the last day, with the clock of the campus. */
  readonly return_hour: number;
};
export const getBorrowChoices = () => call<BorrowChoices>('borrow_choices_v1');
export type LendChoices = {
  readonly most_cents: number;
  readonly most_value_cents: number;
  readonly first_day: string;
  readonly last_day: string;
};
export const getLendChoices = () => call<LendChoices>('lend_choices_v1');
export const saveDays = (item: string, days: readonly string[], hours: number) =>
  call<Item>('save_days_v1', { p_item_id: item, p_days: days, p_hours: hours });
export const requestLoan = (
  key: string,
  item: string,
  days: { readonly first: string; readonly last: string },
  totalCents: number,
  message: string,
) =>
  call<Id>('request_loan_v1', {
    p_key: key,
    p_item_id: item,
    p_first_day: days.first,
    p_last_day: days.last,
    p_total_cents: totalCents,
    p_message: message,
  });
export const suggestDays = (offer: string, firstDay: string) =>
  call<Offer>('suggest_days_v1', { p_offer_id: offer, p_first_day: firstDay });
/** The borrower takes the other days. Needs no new answer of the lender. */
export const takeOtherDays = (offer: string) =>
  call<{ exchange_id?: string }>('answer_days_v1', { p_offer_id: offer, p_take: true });
export const requestGift = (key: string, item: string, message: string, days: readonly string[]) =>
  call<Id>('request_gift_v1', { p_key: key, p_item_id: item, p_message: message, p_days: days });
export const getOffer = (id: string) => call<Offer>('offer_v1', { p_offer_id: id });
export const withdrawOffer = (id: string) => call('withdraw_offer_v1', { p_offer_id: id });
export const answerOffer = (id: string, accept: boolean) =>
  call<{ exchange_id?: string }>('answer_offer_v1', { p_offer_id: id, p_accept: accept });
/** "Yes" to a buyer or a borrower needs a new answer of Stripe about the owner. */
export async function acceptWithStripe(id: string) {
  await askStripe();
  return answerOffer(id, true);
}
export const getItemOffers = (item: string) => call<Offer[]>('item_offers_v1', { p_item_id: item });

const onExchange = <Answer = Exchange>(name: string, id: string, more: object = {}) =>
  call<Answer>(name, { p_exchange_id: id, ...more });
export const getMyExchanges = () => call<MyExchanges>('my_exchanges_v1');
export const getExchange = (id: string) => onExchange('exchange_v1', id);
export const getPlanChoices = (id: string) => onExchange<PlanChoices>('plan_choices_v1', id);
export const suggestPlan = (
  id: string,
  plan: { place: string; startsAt: string; sign: string; note: string },
) =>
  onExchange('suggest_plan_v1', id, {
    p_place_id: plan.place,
    p_starts_at: plan.startsAt,
    p_sign: plan.sign,
    p_note: plan.note,
  });
export const agreePlan = (plan: string) => call<Exchange>('agree_plan_v1', { p_plan_id: plan });
export const sayLate = (id: string, minutes: number) =>
  onExchange('late_v1', id, { p_minutes: minutes });
export const arrive = (id: string) => onExchange('arrive_v1', id);
export const sayMissed = (id: string) => onExchange('missed_v1', id);
export const acceptItem = (id: string) => onExchange('check_v1', id);
export const confirmPhotos = (id: string) => onExchange('confirm_photos_v1', id);
export const showCode = (id: string) =>
  onExchange<{ code: string; until: string }>('show_code_v1', id);
export const sendCodeOfOther = (id: string, code: string) =>
  onExchange<{ result: 'done' | 'wrong' | 'old' }>('use_code_v1', id, { p_code: code });
export const cancelExchange = (id: string, reason: CancelReason, message = '') =>
  onExchange('cancel_exchange_v1', id, { p_reason: reason, p_message: message });

/** The lender looked at the item, or would like to look at it at home. */
export const finishReturn = (id: string, accept: boolean) =>
  onExchange('finish_return_v1', id, { p_accept: accept });
export const reportDamage = (
  key: string,
  id: string,
  kind: DamageKind,
  cents: number | null,
  words: string,
) =>
  onExchange('report_damage_v1', id, { p_key: key, p_kind: kind, p_cents: cents, p_words: words });
export const askReview = (id: string, words: string) =>
  onExchange('ask_review_v1', id, { p_words: words });

export const sendReview = (id: string, { stars, tags, comment }: Review) =>
  onExchange('review_v1', id, { p_stars: stars, p_tags: tags, p_comment: comment });

/** `asker` is only for the owner of the item, who answers one of several students. */
export const openChat = (item: string, asker: string | null = null) =>
  call<Id>('open_chat_v1', { p_item_id: item, p_username: asker });
export const getChat = (id: string) => call<Chat>('chat_v1', { p_chat_id: id });
export const getChats = () => call<ChatLine[]>('my_chats_v1');
export const sendMessage = (key: string, chat: string, body: string) =>
  call<Message>('send_message_v1', { p_key: key, p_chat_id: chat, p_body: body });

export const getAccount = () => call<Account>('my_account_v1');
export const changeAccount = (changes: AccountChanges) =>
  call<Account>('change_account_v1', { p_changes: changes });
/** A copy of everything that belongs to this student. */
export const getMyData = () => call<object>('my_data_v1');
export const forgetData = (what: readonly Forgettable[]) => call('forget_v1', { p_what: what });
/** Needs a new code from the school email. Nothing can bring the account back after it. */
export const deleteAccount = (code: string, why: readonly string[]) =>
  callServer<{ deleted: true }>('delete-account', { code, why });

type Received = Pick<Case, 'id' | 'number'>;
export const sendReport = (key: string, about: Reported, reason: ReportReason, words: string) =>
  call<Received>('report_v1', { p_key: key, p_about: about, p_reason: reason, p_words: words });
export const sendImageRequest = (key: string, request: ImageRequest) =>
  call<Received>('image_request_v1', {
    p_key: key,
    p_where: request.where,
    p_contact: request.contact,
    p_may_be_minor: request.mayBeMinor,
    p_signature: request.signature,
    p_is_true: request.isTrue,
  });
export const sendProblem = (key: string, exchange: string, reason: ProblemReason, words: string) =>
  onExchange<Case>('problem_v1', exchange, { p_key: key, p_reason: reason, p_words: words });
export const askTeam = (key: string, kind: QuestionKind, topic: string, words: string) =>
  call<Case>('ask_team_v1', { p_key: key, p_kind: kind, p_topic: topic, p_words: words });
export const getCases = () => call<Case[]>('my_cases_v1');
export const getCase = (id: string) => call<Case>('case_v1', { p_case_id: id });
export const answerCase = (id: string, words: string, agrees: boolean) =>
  call<Case>('answer_case_v1', { p_case_id: id, p_words: words, p_agrees: agrees });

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

/** What Stripe says about the student who wants to earn. Only the backend decides what it means. */
export type EarningsSetup = {
  readonly state:
    | 'not_started'
    | 'not_finished'
    | 'checking'
    | 'ready'
    | 'action_needed'
    | 'paused'
    | 'not_available';
  readonly asks: readonly EarningsQuestion[];
  readonly deadline: string | null;
  /** Since when only Stripe has something to do. */
  readonly checking_at: string | null;
};
export type EarningsQuestion =
  | 'name'
  | 'birthday'
  | 'tax_number'
  | 'address'
  | 'contact'
  | 'bank'
  | 'photo_id'
  | 'terms'
  | 'other';

/** Without an answer of Stripe the last one stays, and the backend decides if it is new enough. */
export const askStripe = async (): Promise<void> => {
  await callServer('earnings-check', {}).catch(() => undefined);
};
/** The limits of a price. */
export type Selling = {
  readonly least_cents: number;
  readonly most_cents: number;
};
export const getSelling = () => call<Selling>('selling_v1');

type Begun = {
  state: Payment['state'] | 'open';
  clientSecret?: string;
  /** Only in a loan: what the sheet is about. */
  kind?: 'hold' | 'price' | 'later';
};
/** The secret opens Stripe's payment sheet. Without one, the payment is confirmed already. */
export const openPayment = (exchange: string, totalCents: number, agreed = false) =>
  callServer<Begun>('payment', {
    exchange_id: exchange,
    total_cents: totalCents,
    ...(agreed && { agreed }),
  });
export const checkPayment = (exchange: string) =>
  callServer<{ state: Begun['state'] }>('payment-check', { exchange_id: exchange });
/** The code of the other student, when an item is sold or lent. The payment is taken before the answer is "done". */
export const handOver = (exchange: string, code: string) =>
  callServer<{ result: 'done' | 'returned' | 'wrong' | 'old' | 'paying' | 'payment_ended' }>(
    'handoff',
    {
      exchange_id: exchange,
      code,
    },
  );

/** Asks Stripe first. When Stripe does not answer, the app shows the last answer. */
export async function getEarningsSetup(): Promise<EarningsSetup> {
  await askStripe();
  return call<EarningsSetup>('my_earnings_setup_v1');
}

type LineBase = {
  readonly id: string;
  /** Below zero when it left the student. */
  readonly cents: number;
  readonly began_at: string;
};
/** One sale or loan: the part of the owner, or what the other student pays. */
export type SaleLine = LineBase & {
  readonly kind: 'sold' | 'bought';
  /** Only in a loan. `hold`: the value of the item. `later`: an amount for damage or loss. */
  readonly part: 'price' | 'hold' | 'later' | null;
  /** dispute: a bank decides. returned: everything went back before the seller had it. */
  readonly state: 'soon' | 'review' | 'paused' | 'ready' | 'held' | 'paid' | 'dispute' | 'returned';
  readonly title: string;
  readonly photo: string | null;
  readonly number: number;
  readonly exchange_id: string;
  readonly name: string | null;
  readonly confirmed_at: string | null;
  readonly report_until: string | null;
  /** Empty until the bank of the buyer says when the card money arrives. */
  readonly ready_at: string | null;
  readonly case_id: string | null;
  readonly dispute: { readonly since: string; readonly is_answered: boolean } | null;
};
type SaleBase = LineBase & Pick<SaleLine, 'title' | 'photo' | 'number' | 'exchange_id' | 'name'>;
/** Money that goes back to the buyer. done: Stripe sent it. The bank can still send it back. */
export type RefundLine = SaleBase & {
  readonly kind: 'refund';
  readonly state: 'sending' | 'done' | 'returned' | 'settled';
  /** The reason of our team. */
  readonly words: string;
  readonly sent_at: string | null;
  readonly ended_at: string | null;
};
/** The part that the seller gives back. `open_cents` is what the next earnings pay. */
export type BackLine = SaleBase & {
  readonly kind: 'back';
  readonly state: 'open' | 'done';
  readonly open_cents: number;
  readonly why: 'refund' | 'dispute';
  readonly words: string | null;
};
export type WithdrawalLine = LineBase & {
  readonly kind: 'withdrawal';
  readonly state: 'sending' | 'paid' | 'returned';
  readonly cost_cents: number;
  readonly bank_cents: number;
  readonly sent_at: string | null;
  readonly arrives_on: string | null;
  readonly ended_at: string | null;
};
export type MoneyLine = SaleLine | WithdrawalLine | RefundLine | BackLine;
/** What a student earned and paid. The backend adds it up, never the phone. */
export type Money = {
  readonly ready_cents: number;
  readonly soon_cents: number;
  readonly holds_cents: number;
  /** What a seller still owes after a refund. */
  readonly debt_cents: number;
  /** Empty while withdrawals are not open. */
  readonly cost_cents: number | null;
  readonly setup: EarningsSetup['state'];
  /** Why a withdrawal is not possible now: one of the words of problem-words.ts. */
  readonly stop: string | null;
  readonly withdrawal_id: string | null;
  readonly lines: readonly MoneyLine[];
};
export const getMoney = () => call<Money>('my_money_v1');

/** Shown, and never saved on this phone. */
export type Bank = { readonly name: string; readonly last4: string };
/** Before a withdrawal Stripe must answer, because the bank account can be a new one. */
export async function getMoneyAndBank(): Promise<{ money: Money; bank: Bank | null }> {
  const { bank } = await callServer<{ bank: Bank | null }>('earnings-check', {});
  return { bank, money: await getMoney() };
}
/** The cost is what the student saw. The backend refuses when it is another one now. */
export async function requestWithdrawal(key: string, cents: number, costCents: number) {
  await askStripe();
  return call<Id>('request_withdrawal_v1', {
    p_key: key,
    p_cents: cents,
    p_cost_cents: costCents,
  });
}
/** The student's own page at Stripe, for the bank account and the tax documents. The link works once. */
export const openStripePage = async () =>
  (await callServer<{ url: string }>('stripe-page', {})).url;

/** A secret for Stripe's form. It works once, so it is never saved. */
export const openEarningsForm = async () =>
  (await callServer<{ clientSecret: string }>('connect-session', {})).clientSecret;

export const sendPhoto = (bytes: ArrayBuffer) =>
  callServer<{ id: string }>('listing-photos', bytes);
export const askForDraft = async (key: string, photos: { [part: string]: string }) =>
  (await callServer<{ draft: AiDraft }>('listing-draft', { key, photos })).draft;
export const sendExchangePhoto = (exchange: string, item: string, bytes: ArrayBuffer) =>
  callServer<Id>(`exchange-photos?exchange=${exchange}&item=${item}`, bytes);
export const getExchangePhotos = async (exchange: string) =>
  (await callServer<{ photos: ExchangePhoto[] }>('exchange-photos', { exchange })).photos;
export const sendCasePhoto = (id: string, bytes: ArrayBuffer) =>
  callServer<Id>(`exchange-photos?case=${id}`, bytes);
export const getCasePhotos = async (id: string) =>
  (await callServer<{ photos: ExchangePhoto[] }>('exchange-photos', { case: id })).photos;
export const photoUrl = (id: string) =>
  supabase.storage.from('listing-photos').getPublicUrl(`${id}.jpg`).data.publicUrl;
