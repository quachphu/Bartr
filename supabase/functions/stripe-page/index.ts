import { ask, required, studentOf } from '../_shared/connect.ts';
import { stripeFor } from '../_shared/stripe.ts';
import { handleStripePage } from './handler.ts';

const stripe = stripeFor(required('STRIPE_SECRET_KEY'), required('APP_ENV'));

Deno.serve((request) =>
  handleStripePage(request, {
    studentOf,
    accountOf: (student) => ask('payout_account_v1', { p_student: student }),
    openPage: async (account) => (await stripe.accounts.createLoginLink(account)).url,
  }),
);
