import { refuse, wordOf } from '../_shared/answers.ts';

type Dependencies = {
  studentOf: (request: Request) => Promise<string | null>;
  accountOf: (student: string) => Promise<string | null>;
  /** A link that works once and only for some minutes. We never save it. */
  openPage: (account: string) => Promise<string>;
};

/** The student's own page at Stripe: the bank account and the tax documents. Stripe asks for its own sign-in. */
export async function handleStripePage(
  request: Request,
  { studentOf, accountOf, openPage }: Dependencies,
): Promise<Response> {
  if (request.method !== 'POST') return refuse(405, 'use_post');
  const student = await studentOf(request);
  if (!student) return refuse(401, 'signed_out');
  try {
    const account = await accountOf(student);
    if (!account) return refuse(400, 'earnings_first');
    return Response.json({ url: await openPage(account) });
  } catch (problem) {
    const word = wordOf(problem);
    return word ? refuse(400, word) : refuse(503, 'stripe_away');
  }
}
