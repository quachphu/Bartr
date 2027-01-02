import type Stripe from 'stripe';

import { refuse, wordOf } from '../_shared/answers.ts';
import { factsOf, type SellerFacts } from '../_shared/stripe.ts';

type Dependencies = {
  studentOf: (request: Request) => Promise<string | null>;
  accountOf: (student: string) => Promise<string | null>;
  readAccount: (account: string) => Promise<Stripe.V2.Core.Account>;
  /** Returns the state. `seenAt` is the moment before we asked, so an old answer never wins. */
  saveFacts: (account: string, facts: SellerFacts, seenAt: Date) => Promise<string | null>;
};

/** Asks Stripe now. The app calls it when the form closes, before publishing and before a paid "yes". */
export async function handleEarningsCheck(
  request: Request,
  { studentOf, accountOf, readAccount, saveFacts }: Dependencies,
): Promise<Response> {
  if (request.method !== 'POST') return refuse(405, 'use_post');
  const student = await studentOf(request);
  if (!student) return refuse(401, 'signed_out');
  try {
    const account = await accountOf(student);
    if (!account) return Response.json({ state: 'not_started' });
    const seenAt = new Date();
    const facts = factsOf(await readAccount(account));
    return Response.json({ state: await saveFacts(account, facts, seenAt) });
  } catch (problem) {
    const word = wordOf(problem);
    return word ? refuse(400, word) : refuse(503, 'stripe_away');
  }
}
