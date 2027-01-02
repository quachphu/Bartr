import { ask, required, studentOf } from '../_shared/connect.ts';
import { makePayer, readPayment, startHold, stripeFor, useCard } from '../_shared/stripe.ts';
import { handlePayment } from './handler.ts';

const stripe = stripeFor(required('STRIPE_SECRET_KEY'), required('APP_ENV'));

Deno.serve((request) =>
  handlePayment(request, {
    studentOf,
    begin: (student, exchange, total, agreed) =>
      ask('begin_payment_v1', {
        p_student: student,
        p_exchange: exchange,
        p_total_cents: total,
        p_agreed: agreed,
      }),
    payer: async (student, email) =>
      ask('save_payer_v1', {
        p_student: student,
        p_customer: await makePayer(stripe, student, email),
      }),
    start: (payment) => startHold(stripe, payment),
    saveIntent: (payment, intent) =>
      ask('save_payment_intent_v1', { p_payment: payment, p_intent: intent }),
    use: ({ id, card }, intent) => useCard(stripe, intent, card ?? '', { alone: false, once: id }),
    read: (intent) => readPayment(stripe, intent),
    saveFacts: (intent, facts, seenAt) =>
      ask('update_payment_v1', { p_intent: intent, p_facts: facts, p_seen_at: seenAt }),
  }),
);
