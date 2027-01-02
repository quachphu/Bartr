import type Stripe from 'stripe';

import { bodyOf, isId, refuse, wordOf } from '../_shared/answers.ts';
import { paymentFactsOf, type PaymentFacts } from '../_shared/stripe.ts';

type Dependencies = {
  studentOf: (request: Request) => Promise<string | null>;
  /** Checks the code. `paying`: it is right, and from now on the worker finishes what we cannot. */
  begin: (
    student: string,
    exchange: string,
    code: string,
  ) => Promise<{ result: string; intent?: string }>;
  take: (intent: string) => Promise<Stripe.PaymentIntent>;
  saveFacts: (intent: string, facts: PaymentFacts, seenAt: Date) => Promise<string | null>;
};

/**
 * Both students are at the meetup. The money is taken first, and only then both phones say "done". Without a
 * clear answer of Stripe the result is `paying`: the app says "Please keep the item" and asks again.
 */
export async function handleHandoff(
  request: Request,
  { studentOf, begin, take, saveFacts }: Dependencies,
): Promise<Response> {
  if (request.method !== 'POST') return refuse(405, 'use_post');
  const student = await studentOf(request);
  if (!student) return refuse(401, 'signed_out');
  const { exchange_id: exchange, code } = await bodyOf(request);
  if (!isId(exchange) || typeof code !== 'string') return refuse(400, 'not_found');

  let begun: Awaited<ReturnType<Dependencies['begin']>>;
  try {
    begun = await begin(student, exchange, code);
  } catch (problem) {
    const word = wordOf(problem);
    return word ? refuse(400, word) : refuse(503, 'stripe_away');
  }
  if (!begun.intent) return Response.json({ result: begun.result });
  try {
    const seenAt = new Date();
    const facts = paymentFactsOf(await take(begun.intent));
    const state = await saveFacts(begun.intent, facts, seenAt);
    if (state === 'charged') return Response.json({ result: 'done' });
    if (state === 'ended') return Response.json({ result: 'payment_ended' });
  } catch {
    // The worker asks Stripe again in a minute. Nobody hands over the item until we know.
  }
  return Response.json({ result: 'paying' });
}
