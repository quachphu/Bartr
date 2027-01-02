import { refuse, wordOf } from '../_shared/answers.ts';

type Dependencies = {
  whoIs: (request: Request) => Promise<{ id: string; email: string } | null>;
  isRightCode: (email: string, code: string) => Promise<boolean>;
  /** Throws the short word of the database, for example while an exchange is open. */
  leave: (student: string, why: string[]) => Promise<void>;
  deleteUser: (student: string) => Promise<void>;
};

/**
 * Deletes the account of the student who asks. `{ "code": "123456", "why": ["moving"] }`
 * A phone that is logged in is not enough: the new code proves that the student has the email too.
 */
export async function handleDeleteAccount(
  request: Request,
  services: Dependencies,
): Promise<Response> {
  if (request.method !== 'POST') return refuse(405, 'use_post');
  const student = await services.whoIs(request);
  if (!student) return refuse(401, 'signed_out');
  const body = (await request.json().catch(() => null)) as { code?: unknown; why?: unknown } | null;
  const code = body?.code;
  try {
    if (typeof code !== 'string' || !/^\d{6}$/.test(code)) return refuse(400, 'wrong_code');
    if (!(await services.isRightCode(student.email, code))) return refuse(400, 'wrong_code');
    const why = Array.isArray(body?.why) ? body.why : [];
    await services.leave(
      student.id,
      why.filter((reason): reason is string => typeof reason === 'string'),
    );
    await services.deleteUser(student.id);
    return Response.json({ deleted: true });
  } catch (problem) {
    const word = wordOf(problem);
    return word ? refuse(400, word) : refuse(500, 'unknown');
  }
}
