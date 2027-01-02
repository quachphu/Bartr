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

export type SellerFacts = {
  transfers: string;
  payouts: string;
  waits_for_student: boolean;
  waits_for_stripe: boolean;
  is_closed: boolean;
  /** Which kinds of questions are open. The app names them in our words. */
  asks: string[];
  deadline: string | null;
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
export function factsOf(account: Stripe.V2.Core.Account): SellerFacts {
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
  };
}

export const readSeller = (stripe: Stripe, id: string) =>
  stripe.v2.core.accounts.retrieve(id, { include: ['configuration.recipient', 'requirements'] });
