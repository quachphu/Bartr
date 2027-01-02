import { ask, required, studentOf } from '../_shared/connect.ts';
import { stripeFor } from '../_shared/stripe.ts';
import { handleConnectSession } from './handler.ts';

const stripe = stripeFor(required('STRIPE_SECRET_KEY'), required('APP_ENV'));

Deno.serve((request) =>
  handleConnectSession(request, {
    studentOf,
    begin: (student) => ask('begin_earnings_v1', { p_student: student }),
    createAccount: async (details, idempotencyKey) =>
      (await stripe.v2.core.accounts.create(details, { idempotencyKey })).id,
    saveAccount: (student, account) =>
      ask('save_payout_account_v1', { p_student: student, p_account: account }),
    openForm: async (account) => {
      const { client_secret } = await stripe.accountSessions.create({
        account,
        components: {
          account_onboarding: { enabled: true },
          notification_banner: { enabled: true },
        },
      });
      return client_secret;
    },
  }),
);
