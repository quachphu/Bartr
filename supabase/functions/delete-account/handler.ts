import { refuse, wordOf } from '../_shared/answers.ts';

type Dependencies = {
  whoIs: (request: Request) => Promise<{ id: string; email: string } | null>;
  /** The student whose email received this code. Null for a wrong or old code. */
  ownerOfCode: (email: string, code: string) => Promise<string | null>;
  /** Throws the short word of the database, for example while an exchange is open. */
  leave: (student: string, why: string[]) => Promise<void>;
  deleteUser: (student: string) => Promise<void>;
};

type Sent = { code?: unknown; why?: unknown; email?: unknown } | null;

/**
 * Deletes the account of the student who asks. `{ "code": "123456", "why": ["moving"] }`
 * A phone that is logged in is not enough: the new code proves that the student has the email too.
 * On the website nobody is logged in, so the email comes with the code: `{ "email": "…", "code": "…" }`
 */
export async function handleDeleteAccount(
  request: Request,
  services: Dependencies,
): Promise<Response> {
  if (request.method !== 'POST') return refuse(405, 'use_post');
  const student = await services.whoIs(request);
  const body = (await request.json().catch(() => null)) as Sent;
  const email = student ? student.email : body?.email;
  if (typeof email !== 'string') return refuse(401, 'signed_out');
  const code = body?.code;
  try {
    if (typeof code !== 'string' || !/^\d{6}$/.test(code)) return refuse(400, 'wrong_code');
    const owner = await services.ownerOfCode(email, code);
    if (!owner || (student && student.id !== owner)) return refuse(400, 'wrong_code');
    const why = Array.isArray(body?.why) ? body.why : [];
    await services.leave(
      owner,
      why.filter((reason): reason is string => typeof reason === 'string'),
    );
    await services.deleteUser(owner);
    return Response.json({ deleted: true });
  } catch (problem) {
    const word = wordOf(problem);
    return word ? refuse(400, word) : refuse(500, 'unknown');
  }
}
