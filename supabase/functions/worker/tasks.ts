import type Stripe from 'stripe';

import {
  factsOf,
  paymentFactsOf,
  readPayment,
  readSeller,
  releasePayment,
  takePayment,
} from '../_shared/stripe.ts';
import type { Job } from './handler.ts';

type Ask = <Answer>(name: string, values: Record<string, unknown>) => Promise<Answer>;

/** Each task can run again at any time: it does the work once, or sees that it is done. */
export function tasks(stripe: Stripe, ask: Ask) {
  /** Changes or reads the payment at Stripe, then saves what is true. `over`: with these states the job is done. */
  const settle =
    (act: (stripe: Stripe, intent: string) => Promise<Stripe.PaymentIntent>, over?: string[]) =>
    async ({ intent = '' }: Job['payload']) => {
      const seenAt = new Date();
      const facts = paymentFactsOf(await act(stripe, intent));
      const state = await ask<string | null>('update_payment_v1', {
        p_intent: intent,
        p_facts: facts,
        p_seen_at: seenAt,
      });
      if (state && over && !over.includes(state)) throw new Error('not_finished');
    };
  return {
    read_seller: async ({ account = '' }: Job['payload']) => {
      const seenAt = new Date();
      const facts = factsOf(await readSeller(stripe, account));
      await ask('update_payout_account_v1', {
        p_account: account,
        p_facts: facts,
        p_seen_at: seenAt,
      });
    },
    read_payment: settle(readPayment),
    take_payment: settle(takePayment, ['charged', 'ended']),
    release_payment: settle(releasePayment, ['released', 'ended']),
  };
}
