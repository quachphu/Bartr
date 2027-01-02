import type Stripe from 'stripe';

import { bodyOf, isId, refuse, wordOf } from '../_shared/answers.ts';
import { paymentFactsOf, type PaymentFacts } from '../_shared/stripe.ts';

type Dependencies = {
  studentOf: (request: Request) => Promise<string | null>;
  intentOf: (student: string, exchange: string) => Promise<string | null>;
  read: (intent: string) => Promise<Stripe.PaymentIntent>;
  saveFacts: (intent: string, facts: PaymentFacts, seenAt: Date) => Promise<string | null>;
};

/** Closing the payment sheet is not an answer. We ask Stripe, and the database says what is true now. */
export async function handlePaymentCheck(
  request: Request,
  { studentOf, intentOf, read, saveFacts }: Dependencies,
): Promise<Response> {
  if (request.method !== 'POST') return refuse(405, 'use_post');
  const student = await studentOf(request);
  if (!student) return refuse(401, 'signed_out');
  const { exchange_id: exchange } = await bodyOf(request);
  if (!isId(exchange)) return refuse(400, 'not_found');
  try {
    const intent = await intentOf(student, exchange);
    if (!intent) return Response.json({ state: 'waiting' });
    const seenAt = new Date();
    const facts = paymentFactsOf(await read(intent));
    return Response.json({ state: await saveFacts(intent, facts, seenAt) });
  } catch (problem) {
    const word = wordOf(problem);
    return word ? refuse(400, word) : refuse(503, 'stripe_away');
  }
}
