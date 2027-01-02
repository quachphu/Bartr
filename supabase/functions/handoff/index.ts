import { ask, required, studentOf } from '../_shared/connect.ts';
import { stripeFor, takePayment } from '../_shared/stripe.ts';
import { handleHandoff } from './handler.ts';

const stripe = stripeFor(required('STRIPE_SECRET_KEY'), required('APP_ENV'));

Deno.serve((request) =>
  handleHandoff(request, {
    studentOf,
    begin: (student, exchange, code) =>
      ask('begin_handoff_v1', { p_student: student, p_exchange: exchange, p_code: code }),
    take: (intent) => takePayment(stripe, intent),
    saveFacts: (intent, facts, seenAt) =>
      ask('update_payment_v1', { p_intent: intent, p_facts: facts, p_seen_at: seenAt }),
  }),
);
