import { refuse, wordOf } from '../_shared/answers.ts';
import { factsOf, type SellerAtStripe, type SellerFacts } from '../_shared/stripe.ts';

type Dependencies = {
  studentOf: (request: Request) => Promise<string | null>;
  accountOf: (student: string) => Promise<string | null>;
  readAccount: (account: string) => Promise<SellerAtStripe>;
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
    const seller = await readAccount(account);
    const state = await saveFacts(account, factsOf(seller), seenAt);
    const bank = seller.bank && { name: seller.bank.name, last4: seller.bank.last4 };
    return Response.json({ state, bank });
  } catch (problem) {
    const word = wordOf(problem);
    return word ? refuse(400, word) : refuse(503, 'stripe_away');
  }
}
