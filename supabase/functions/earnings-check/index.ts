import { ask, required, studentOf } from '../_shared/connect.ts';
import { readSeller, stripeFor } from '../_shared/stripe.ts';
import { handleEarningsCheck } from './handler.ts';

const stripe = stripeFor(required('STRIPE_SECRET_KEY'), required('APP_ENV'));

Deno.serve((request) =>
  handleEarningsCheck(request, {
    studentOf,
    accountOf: (student) => ask('payout_account_v1', { p_student: student }),
    readAccount: (account) => readSeller(stripe, account),
    saveFacts: (account, facts, seenAt) =>
      ask('update_payout_account_v1', { p_account: account, p_facts: facts, p_seen_at: seenAt }),
  }),
);
