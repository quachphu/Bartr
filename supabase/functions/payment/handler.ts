import type Stripe from 'stripe';

import { bodyOf, isId, refuse, wordOf } from '../_shared/answers.ts';
import { paymentFactsOf, type Payment, type PaymentFacts } from '../_shared/stripe.ts';

type Dependencies = {
  studentOf: (request: Request) => Promise<string | null>;
  /** The payment of this buyer. The amount comes from the database, and the phone's amount must be the same. */
  begin: (student: string, exchange: string, total: number) => Promise<Payment>;
  start: (payment: Payment) => Promise<Stripe.PaymentIntent>;
  /** Returns the saved number, or `exchange_ended` when somebody cancelled in this moment. */
  saveIntent: (payment: string, intent: string) => Promise<string>;
  read: (intent: string) => Promise<Stripe.PaymentIntent>;
  saveFacts: (intent: string, facts: PaymentFacts, seenAt: Date) => Promise<string | null>;
};

/** The buyer wants to confirm the payment. The answer opens Stripe's payment sheet for exactly this amount. */
export async function handlePayment(
  request: Request,
  { studentOf, begin, start, saveIntent, read, saveFacts }: Dependencies,
): Promise<Response> {
  if (request.method !== 'POST') return refuse(405, 'use_post');
  const student = await studentOf(request);
  if (!student) return refuse(401, 'signed_out');
  const { exchange_id: exchange, total_cents: total } = await bodyOf(request);
  if (!isId(exchange) || !Number.isSafeInteger(total)) return refuse(400, 'not_found');
  try {
    const payment = await begin(student, exchange, total as number);
    if (payment.state !== 'waiting') return Response.json({ state: payment.state });

    const seenAt = new Date();
    let intent: Stripe.PaymentIntent;
    if (payment.intent) {
      intent = await read(payment.intent);
      // It worked before, but the phone was closed. So we do not ask the buyer a second time.
      if (!/^requires_(payment_method|confirmation|action)$/.test(intent.status)) {
        const state = await saveFacts(intent.id, paymentFactsOf(intent), seenAt);
        return Response.json({ state });
      }
    } else {
      intent = await start(payment);
      if ((await saveIntent(payment.id, intent.id)) === 'exchange_ended') {
        return refuse(400, 'exchange_ended');
      }
    }
    return Response.json({ state: 'waiting', clientSecret: intent.client_secret });
  } catch (problem) {
    const word = wordOf(problem);
    return word ? refuse(400, word) : refuse(503, 'stripe_away');
  }
}
