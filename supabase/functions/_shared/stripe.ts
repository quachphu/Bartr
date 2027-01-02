import Stripe from 'stripe';

/** Webhook endpoints use the same version. We change it on purpose, together with `npm run test:stripe`. */
const apiVersion = '2026-12-16.endive';
const website = 'https://bartrinc.com';

/** One way to Stripe. It stops when the kind of the key does not fit the place where it runs. */
export function stripeFor(key: string, place: string): Stripe {
  const kind = /^[sr]k_(test|live)_/.exec(key)?.[1];
  if (!kind) throw new Error('This is not a secret key of Stripe.');
  if (!['local', 'staging', 'production'].includes(place)) {
    throw new Error('APP_ENV must be local, staging or production.');
  }
  if (kind === 'live' && place !== 'production') throw new Error('A live key outside production.');
  if (kind === 'test' && place === 'production') throw new Error('A test key in production.');
  return new Stripe(key, { apiVersion, maxNetworkRetries: 2, timeout: 10_000 });
}

export type SellerPerson = { email: string; first_name: string; last_name: string };

/** Nobody can change `dashboard`, `fees_collector` and `losses_collector` later. See docs/engineering/seller-accounts.md. */
export const sellerDetails = ({ email, first_name, last_name }: SellerPerson) =>
  ({
    contact_email: email,
    display_name: `${first_name} ${last_name}`,
    dashboard: 'express',
    defaults: {
      currency: 'usd',
      responsibilities: { fees_collector: 'application', losses_collector: 'application' },
      profile: {
        business_url: website,
        product_description: 'Sells, swaps and lends used clothes to other students on campus.',
      },
    },
    identity: {
      country: 'US',
      entity_type: 'individual',
      individual: { given_name: first_name, surname: last_name, email },
    },
    configuration: {
      recipient: { capabilities: { stripe_balance: { stripe_transfers: { requested: true } } } },
    },
  }) satisfies Stripe.V2.Core.AccountCreateParams;

/** Only for the student who owns it, and only to show it. We save the id, never the name or the digits. */
export type Bank = { id: string; name: string; last4: string };
/** Always both: a new bank account must never be overlooked. */
export type SellerAtStripe = { account: Stripe.V2.Core.Account; bank: Bank | null };

export type SellerFacts = {
  transfers: string;
  payouts: string;
  waits_for_student: boolean;
  waits_for_stripe: boolean;
  is_closed: boolean;
  /** Which kinds of questions are open. The app names them in our words. */
  asks: string[];
  deadline: string | null;
  /** The id of the bank account at Stripe. */
  bank: string | null;
};

const kinds = [
  ['photo_id', /document|proof/],
  ['birthday', /date_of_birth/],
  ['tax_number', /id_number/],
  ['address', /address/],
  ['name', /given_name|surname|_name/],
  ['contact', /phone|email/],
  ['bank', /external_account|payout|bank/],
  ['terms', /terms_of_service/],
] as const;
const kindOf = (question: string) =>
  kinds.find(([, words]) => words.test(question))?.[0] ?? 'other';

/** Only facts. The database decides what they mean. A missing answer counts as "not yet". */
export function factsOf({ account, bank }: SellerAtStripe): SellerFacts {
  const balance = account.configuration?.recipient?.capabilities?.stripe_balance;
  const entries = account.requirements?.entries;
  const waitsFor = (who: 'user' | 'stripe') =>
    entries?.filter((entry) => entry.awaiting_action_from === who);
  const open = waitsFor('user');
  return {
    transfers: balance?.stripe_transfers?.status ?? 'restricted',
    payouts: balance?.payouts?.status ?? 'restricted',
    waits_for_student: open ? open.length > 0 : true,
    waits_for_stripe: (waitsFor('stripe')?.length ?? 0) > 0,
    is_closed: account.closed ?? false,
    asks: [...new Set(open?.map(({ description }) => kindOf(description)))].sort(),
    deadline: account.requirements?.summary?.minimum_deadline?.time ?? null,
    bank: bank?.id ?? null,
  };
}

export async function readSeller(stripe: Stripe, id: string): Promise<SellerAtStripe> {
  const [account, { data }] = await Promise.all([
    stripe.v2.core.accounts.retrieve(id, { include: ['configuration.recipient', 'requirements'] }),
    stripe.accounts.listExternalAccounts(id, { limit: 10 }),
  ]);
  const used = data.find((one) => one.default_for_currency) ?? data[0];
  const name = used && (used.object === 'card' ? used.brand : used.bank_name);
  const bank = used ? { id: used.id, name: name ?? 'Bank', last4: used.last4 } : null;
  return { account, bank };
}

/** What our database knows about a payment. */
export type Payment = {
  id: string;
  state: string;
  intent: string | null;
  total_cents: number;
  exchange_id: string;
  email: string;
  /** Only for a loan. `hold`: the value of the item. `later`: a decided amount after the hold ended. */
  kind?: 'price' | 'hold' | 'later';
  /** The borrower at Stripe, and the saved card. Both are only numbers. */
  customer?: string | null;
  card?: string | null;
};
export type PaymentFacts = {
  status: string;
  captured_cents: number;
  capture_before: string | null;
  cost_cents: number | null;
  charge: string | null;
  /** The number of the card at Stripe, for a loan. */
  card: string | null;
  /** When the card money arrives in our balance. */
  available_on: string | null;
};

/** Only facts, like `factsOf` for a seller. No card, no name and no email. */
export function paymentFactsOf(intent: Stripe.PaymentIntent): PaymentFacts {
  const charge = typeof intent.latest_charge === 'object' ? intent.latest_charge : null;
  const moved =
    charge && typeof charge.balance_transaction === 'object' ? charge.balance_transaction : null;
  const until = charge?.payment_method_details?.card?.capture_before;
  const card = intent.payment_method;
  return {
    status: intent.status,
    captured_cents: intent.amount_received,
    capture_before: until ? new Date(until * 1000).toISOString() : null,
    cost_cents: moved?.fee ?? null,
    charge: charge?.id ?? null,
    card: typeof card === 'string' ? card : (card?.id ?? null),
    available_on: moved ? new Date(moved.available_on * 1000).toISOString() : null,
  };
}

const withCharge = { expand: ['latest_charge.balance_transaction'] };
export const readPayment = (stripe: Stripe, intent: string) =>
  stripe.paymentIntents.retrieve(intent, withCharge);

/**
 * A hold: the bank keeps the amount, and we take it only at the handoff. Only cards, with Apple Pay and Google
 * Pay, because only they say how long a hold lasts. The buyer confirms it on the phone, never our server.
 * In a loan, the hold also saves the card. The borrower read this and agreed before.
 */
export const startHold = (
  stripe: Stripe,
  { id, total_cents, exchange_id, email, kind, customer }: Payment,
) =>
  stripe.paymentIntents.create(
    {
      amount: total_cents,
      currency: 'usd',
      capture_method: kind === 'later' ? 'automatic' : 'manual',
      allowed_payment_method_types: ['card'],
      transfer_group: exchange_id,
      receipt_email: email,
      metadata: { payment: id },
      ...(customer && { customer }),
      ...(kind === 'hold' && { setup_future_usage: 'off_session' }),
    },
    { idempotencyKey: `payment:${id}` },
  );

/** A borrower needs a number at Stripe, because only a card with an owner can be used again. */
export const makePayer = async (stripe: Stripe, student: string, email: string) =>
  (await stripe.customers.create({ email }, { idempotencyKey: `payer:${student}` })).id;

/**
 * Uses the card that the borrower chose for the hold. `alone`: the student is not there, so the bank must decide
 * without a question. `once` makes a second call find the first one.
 */
export const useCard = (
  stripe: Stripe,
  intent: string,
  card: string,
  { alone, once }: { alone: boolean; once: string },
) =>
  stripe.paymentIntents.confirm(
    intent,
    {
      payment_method: card,
      // The card is saved already. Stripe refuses to save one while nobody can answer.
      ...(alone && { off_session: true, setup_future_usage: '' as const }),
      ...withCharge,
    },
    { idempotencyKey: `use:${once}` },
  );
/** Nobody confirmed it yet, or the bank has a question. */
export const isUnconfirmed = ({ status }: Stripe.PaymentIntent) =>
  /^requires_(payment_method|confirmation|action)$/.test(status);
/** The bank said no. This is an answer, not a failure of ours. */
export const isCardNo = (problem: unknown) => problem instanceof Stripe.errors.StripeCardError;

const gone = (problem: unknown) => {
  if (problem instanceof Stripe.errors.StripeInvalidRequestError) return;
  throw problem;
};
export const forgetCard = (stripe: Stripe, card: string) =>
  stripe.paymentMethods.detach(card).catch(gone);
export const forgetPayer = (stripe: Stripe, customer: string) =>
  stripe.customers.del(customer).catch(gone);

/** Both change the payment once, also when they are called again. After a refusal, we look at what is true. */
export const takePayment = (stripe: Stripe, intent: string, cents?: number) =>
  stripe.paymentIntents
    .capture(
      intent,
      { ...(cents && { amount_to_capture: cents }), ...withCharge },
      { idempotencyKey: `take:${intent}` },
    )
    .catch(() => readPayment(stripe, intent));
export const releasePayment = (stripe: Stripe, intent: string) =>
  stripe.paymentIntents
    .cancel(intent, withCharge, { idempotencyKey: `release:${intent}` })
    .catch(() => readPayment(stripe, intent));

/** True for a clear "no": Stripe understood the question and made nothing. Silence is never a "no". */
export const isRefusal = (problem: unknown): problem is Stripe.errors.StripeError =>
  problem instanceof Stripe.errors.StripeInvalidRequestError ||
  problem instanceof Stripe.errors.StripePermissionError;

/**
 * Our rules for the balance of a seller: the student decides when to withdraw, and Stripe never takes money from
 * the student's bank by itself. A new account begins with the opposite, so we set it before money is sent.
 */
export const keepOurRules = (stripe: Stripe, account: string) =>
  stripe.balanceSettings.update(
    { payments: { debit_negative_balances: false, payouts: { schedule: { interval: 'manual' } } } },
    { stripeAccount: account },
  );

export type Transfer = {
  id: string;
  state: string;
  cents: number;
  account: string;
  charge: string | null;
  exchange_id: string | null;
  refusals: number;
};
/** With `source_transaction` it waits for the money of this sale, so it never uses the money of somebody else. */
export const sendTransfer = (stripe: Stripe, one: Transfer) =>
  stripe.transfers.create(
    {
      amount: one.cents,
      currency: 'usd',
      destination: one.account,
      metadata: { transfer: one.id },
      ...(one.charge && { source_transaction: one.charge }),
      ...(one.exchange_id && { transfer_group: one.exchange_id }),
    },
    { idempotencyKey: `transfer:${one.id}:${String(one.refusals)}` },
  );

export type Withdrawal = {
  id: string;
  state: string;
  stripe_id: string | null;
  bank_cents: number;
  account: string;
  refusals: number;
  costs: { id: string; transfer: string; cents: number; stripe_id: string | null }[];
};
export const sendPayout = (stripe: Stripe, one: Withdrawal) =>
  stripe.payouts.create(
    {
      amount: one.bank_cents,
      currency: 'usd',
      statement_descriptor: 'BARTR',
      metadata: { withdrawal: one.id },
    },
    {
      stripeAccount: one.account,
      idempotencyKey: `withdrawal:${one.id}:${String(one.refusals)}`,
    },
  );
/** The cost of a withdrawal: a part of an older transfer comes back to our balance. */
export const takeCost = (stripe: Stripe, withdrawal: string, cost: Withdrawal['costs'][number]) =>
  stripe.transfers.createReversal(
    cost.transfer,
    { amount: cost.cents, metadata: { cost: cost.id, withdrawal } },
    { idempotencyKey: `cost:${cost.id}` },
  );

export const payoutFactsOf = (payout: Stripe.Payout) => ({
  stripe_id: payout.id,
  status: payout.status,
  arrives_on: new Date(payout.arrival_date * 1000).toISOString(),
  why: payout.failure_code ?? null,
});

export type Refund = {
  id: string;
  state: string;
  stripe_id: string | null;
  intent: string;
  cents: number;
  refusals: number;
};
/** Stripe sends it to the card that paid. There is no other way, so we never ask for a card number. */
export const sendRefund = (stripe: Stripe, one: Refund) =>
  stripe.refunds.create(
    { payment_intent: one.intent, amount: one.cents, metadata: { refund: one.id } },
    { idempotencyKey: `refund:${one.id}:${String(one.refusals)}` },
  );
export const refundFactsOf = (refund: Stripe.Refund) => ({
  stripe_id: refund.id,
  /** Empty when somebody made it in Stripe's Dashboard. */
  refund: refund.metadata?.refund ?? null,
  status: refund.status ?? 'pending',
  why: refund.failure_reason ?? null,
});

export type TransferBack = {
  id: string;
  transfer: string;
  cents: number;
  stripe_id: string | null;
  refusals: number;
};
export const takeBack = (stripe: Stripe, one: TransferBack) =>
  stripe.transfers.createReversal(
    one.transfer,
    { amount: one.cents, metadata: { back: one.id } },
    { idempotencyKey: `back:${one.id}:${String(one.refusals)}` },
  );

/** Every movement of money says what is true now: a bank takes it, and gives it back when we win. */
export const disputeFactsOf = (dispute: Stripe.Dispute) => {
  const { id, status, reason, payment_intent: paid, balance_transactions: moves } = dispute;
  const until = dispute.evidence_details.due_by;
  return {
    stripe_id: id,
    intent: typeof paid === 'string' ? paid : (paid?.id ?? null),
    status,
    reason,
    taken_cents: 0 - moves.reduce((sum, { amount }) => sum + amount, 0),
    fee_cents: moves.reduce((sum, { fee }) => sum + fee, 0),
    answer_by: until ? new Date(until * 1000).toISOString() : null,
  };
};

/** All dollars that Stripe keeps for one account: ready, on the way, and kept back for the balances of sellers. */
export const balanceOf = ({ available, pending, connect_reserved }: Stripe.Balance) =>
  [...available, ...pending, ...(connect_reserved ?? [])]
    .filter(({ currency }) => currency === 'usd')
    .reduce((sum, { amount }) => sum + amount, 0);
