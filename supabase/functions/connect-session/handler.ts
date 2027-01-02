import { refuse, wordOf } from '../_shared/answers.ts';
import { sellerDetails, type SellerPerson } from '../_shared/stripe.ts';

type Dependencies = {
  studentOf: (request: Request) => Promise<string | null>;
  /** The account, or the details for a new one. It throws the short word of the database. */
  begin: (student: string) => Promise<{ account: string } | ({ account: null } & SellerPerson)>;
  createAccount: (details: ReturnType<typeof sellerDetails>, key: string) => Promise<string>;
  /** Returns the account that is saved, also when another request was first. */
  saveAccount: (student: string, account: string) => Promise<string>;
  /** A secret for Stripe's form and banner. It works once and we never save it. */
  openForm: (account: string) => Promise<string>;
};

/** "Begin" and "Continue" on the earnings setup. The student is the session, never something in the body. */
export async function handleConnectSession(
  request: Request,
  { studentOf, begin, createAccount, saveAccount, openForm }: Dependencies,
): Promise<Response> {
  if (request.method !== 'POST') return refuse(405, 'use_post');
  const student = await studentOf(request);
  if (!student) return refuse(401, 'signed_out');
  try {
    const began = await begin(student);
    // The same key gives the same account, also when we stopped before saving it.
    const account =
      began.account ??
      (await saveAccount(
        student,
        await createAccount(sellerDetails(began), `payout-account:${student}`),
      ));
    return Response.json({ clientSecret: await openForm(account) });
  } catch (problem) {
    const word = wordOf(problem);
    return word ? refuse(400, word) : refuse(503, 'stripe_away');
  }
}
