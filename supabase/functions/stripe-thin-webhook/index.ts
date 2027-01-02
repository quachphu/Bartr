import { ask, required } from '../_shared/connect.ts';
import { readSeller, stripeFor } from '../_shared/stripe.ts';
import { handleAccountEvent } from './handler.ts';

const stripe = stripeFor(required('STRIPE_SECRET_KEY'), required('APP_ENV'));
// Another endpoint at Stripe, so another secret. Without it, the function does not start.
const secret = required('STRIPE_THIN_WEBHOOK_SECRET');

Deno.serve((request) =>
  handleAccountEvent(request, {
    parse: (body, signature) => stripe.parseEventNotificationAsync(body, signature, secret),
    readAccount: (account) => readSeller(stripe, account),
    saveFacts: (account, facts, seenAt) =>
      ask('update_payout_account_v1', { p_account: account, p_facts: facts, p_seen_at: seenAt }),
  }),
);
