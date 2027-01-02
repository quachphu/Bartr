import { ask, required, studentOf } from '../_shared/connect.ts';
import { readPayment, startHold, stripeFor } from '../_shared/stripe.ts';
import { handlePayment } from './handler.ts';

const stripe = stripeFor(required('STRIPE_SECRET_KEY'), required('APP_ENV'));

Deno.serve((request) =>
  handlePayment(request, {
    studentOf,
    begin: (student, exchange, total) =>
      ask('begin_payment_v1', { p_student: student, p_exchange: exchange, p_total_cents: total }),
    start: (payment) => startHold(stripe, payment),
    saveIntent: (payment, intent) =>
      ask('save_payment_intent_v1', { p_payment: payment, p_intent: intent }),
    read: (intent) => readPayment(stripe, intent),
    saveFacts: (intent, facts, seenAt) =>
      ask('update_payment_v1', { p_intent: intent, p_facts: facts, p_seen_at: seenAt }),
  }),
);
