import { ask, required, studentOf } from '../_shared/connect.ts';
import { readPayment, stripeFor } from '../_shared/stripe.ts';
import { handlePaymentCheck } from './handler.ts';

const stripe = stripeFor(required('STRIPE_SECRET_KEY'), required('APP_ENV'));

Deno.serve((request) =>
  handlePaymentCheck(request, {
    studentOf,
    intentOf: (student, exchange) =>
      ask('payment_intent_v1', { p_student: student, p_exchange: exchange }),
    read: (intent) => readPayment(stripe, intent),
    saveFacts: (intent, facts, seenAt) =>
      ask('update_payment_v1', { p_intent: intent, p_facts: facts, p_seen_at: seenAt }),
  }),
);
