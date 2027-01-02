import type Stripe from 'stripe';

import { bodyOf, isId, refuse, wordOf } from '../_shared/answers.ts';
import {
  isCardNo,
  isUnconfirmed,
  paymentFactsOf,
  type Payment,
  type PaymentFacts,
} from '../_shared/stripe.ts';

type Dependencies = {
  studentOf: (request: Request) => Promise<string | null>;
  /** The payment of this buyer. The amount comes from the database, and the phone's amount must be the same. */
  begin: (student: string, exchange: string, total: number, agreed: boolean) => Promise<Payment>;
  /** The number of a borrower at Stripe. Made once. */
  payer: (student: string, email: string) => Promise<string>;
  start: (payment: Payment) => Promise<Stripe.PaymentIntent>;
  /** Returns the saved number, or `exchange_ended` when somebody cancelled in this moment. */
  saveIntent: (payment: string, intent: string) => Promise<string>;
  /** In a loan: the price with the card of the hold, so the borrower confirms only once. */
  use: (payment: Payment, intent: string) => Promise<Stripe.PaymentIntent>;
  read: (intent: string) => Promise<Stripe.PaymentIntent>;
  saveFacts: (intent: string, facts: PaymentFacts, seenAt: Date) => Promise<string | null>;
};

/**
 * The buyer wants to confirm the payment. The answer opens Stripe's payment sheet for exactly this amount.
 * In a loan, the phone asks two times: first for the card hold, then for the price.
 */
export async function handlePayment(
  request: Request,
  { studentOf, begin, payer, start, saveIntent, use, read, saveFacts }: Dependencies,
): Promise<Response> {
  if (request.method !== 'POST') return refuse(405, 'use_post');
  const student = await studentOf(request);
  if (!student) return refuse(401, 'signed_out');
  const { exchange_id: exchange, total_cents: total, agreed } = await bodyOf(request);
  if (!isId(exchange) || !Number.isSafeInteger(total)) return refuse(400, 'not_found');
  try {
    const payment = await begin(student, exchange, total as number, agreed === true);
    const { kind } = payment;
    const answer = (more: object) => Response.json({ ...(kind && { kind }), ...more });
    if (payment.state !== 'waiting' && payment.state !== 'open') {
      return answer({ state: payment.state });
    }

    let seenAt = new Date();
    let intent: Stripe.PaymentIntent;
    if (payment.intent) {
      intent = await read(payment.intent);
    } else {
      if (kind) payment.customer ??= await payer(student, payment.email);
      intent = await start(payment);
      if ((await saveIntent(payment.id, intent.id)) === 'exchange_ended') {
        return refuse(400, 'exchange_ended');
      }
      if (kind === 'price' && payment.card) {
        seenAt = new Date();
        // After a "no", the sheet opens and the borrower can choose another card for this amount.
        intent = await use(payment, intent.id).catch((problem: unknown) => {
          if (isCardNo(problem)) return intent;
          throw problem;
        });
      }
    }
    // It worked, now or before, when the phone was closed. So we do not ask the buyer a second time.
    if (!isUnconfirmed(intent)) {
      return answer({ state: await saveFacts(intent.id, paymentFactsOf(intent), seenAt) });
    }
    return answer({ state: 'waiting', clientSecret: intent.client_secret });
  } catch (problem) {
    const word = wordOf(problem);
    return word ? refuse(400, word) : refuse(503, 'stripe_away');
  }
}
