import { refuse, wordOf } from '../_shared/answers.ts';

/** Only numbers of things. The work asks the database for everything else, because that can change. */
type Names =
  | 'account'
  | 'back'
  | 'card'
  | 'customer'
  | 'dispute'
  | 'intent'
  | 'payment'
  | 'place'
  | 'refund'
  | 'transfer'
  | 'withdrawal';
export type Job = {
  id: number;
  kind: string;
  try: number;
  payload: Partial<Record<Names, string>> & { cents?: number };
};

type Dependencies = {
  /** Only our clock knows it. At least 32 letters. */
  secret: string;
  /** Adds the work that only the time starts. */
  plan: () => Promise<unknown>;
  claim: (most: number) => Promise<Job[]>;
  finish: (id: number, attempt: number, problem: string | null) => Promise<unknown>;
  /** One function for each kind of job. Doing a job twice must be the same as doing it once. */
  work: Partial<Record<string, (payload: Job['payload']) => Promise<unknown>>>;
  now?: () => number;
};

const together = 10;
const longest = 30_000;

const digest = async (text: string) =>
  new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))).join();

/**
 * Does the work that waits in `app.jobs`. The clock of the database calls it every minute. Two calls at the
 * same moment are fine: the database never gives one job to both.
 */
export async function handleWork(
  request: Request,
  { secret, plan, claim, finish, work, now = Date.now }: Dependencies,
): Promise<Response> {
  if (secret.length < 32) throw new Error('WORKER_SECRET needs at least 32 letters.');
  if (request.method !== 'POST') return refuse(405, 'use_post');
  // Two digests: the time of the answer says nothing about the secret.
  const given = request.headers.get('authorization') ?? '';
  if ((await digest(given)) !== (await digest(`Bearer ${secret}`)))
    return refuse(401, 'signed_out');

  const end = now() + longest;
  let done = 0;
  let problems = 0;
  const doOne = async ({ id, kind, try: attempt, payload }: Job) => {
    let problem: string | null = null;
    try {
      const task = work[kind];
      if (!task) throw new Error('unknown_job');
      await task(payload);
      done += 1;
    } catch (error) {
      problem = wordOf(error) ?? 'unknown';
      problems += 1;
      // Never the text of the error: it can hold personal details.
      console.error(`job ${String(id)} ${kind}: ${problem}`);
    }
    await finish(id, attempt, problem);
  };

  await plan();
  while (now() < end) {
    const jobs = await claim(together);
    if (jobs.length === 0) break;
    await Promise.all(jobs.map(doOne));
  }
  return Response.json({ done, problems });
}
