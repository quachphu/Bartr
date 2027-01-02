import { refuse, wordOf } from '../_shared/answers.ts';

/** The website runs on a service that takes at most 4.5 MB in one request. */
const mostBytes = 4_000_000;

/** The phone app reads this file too, in its practice backend, and its own FormData has no `get`. */
type Form = { get: (name: string) => unknown };
type ResumeType = 'pdf' | 'docx';
type Saved = { id: string; number: string; resume_type: ResumeType };
type Dependencies = {
  /** Sending the same key twice gives the same application. It throws the short word of the database. */
  newApplication: (key: string, application: Record<string, unknown>) => Promise<Saved>;
  /** Writes over a file of the same name, so a second attempt repairs the first. */
  store: (id: string, type: ResumeType, bytes: Uint8Array) => Promise<void>;
  resumeStored: (id: string) => Promise<void>;
};

/** Looks at the bytes, because a name can lie. This is not a virus scan. */
export function resumeTypeOf(bytes: Uint8Array): ResumeType | undefined {
  const text = new TextDecoder('latin1').decode(bytes);
  if (text.startsWith('%PDF-')) return 'pdf';
  const isWord = text.startsWith('PK\u0003\u0004') && text.includes('word/document.xml');
  return isWord && !text.includes('vbaProject.bin') ? 'docx' : undefined;
}

/** A person applies on the website: a form with `key`, `application` (JSON) and `resume` (a file). */
export async function handleApplication(
  request: Request,
  services: Dependencies,
): Promise<Response> {
  if (request.method !== 'POST') return refuse(405, 'use_post');
  const form = (await request.formData().catch(() => null)) as unknown as Form | null;
  const key = form?.get('key');
  const application = read(form?.get('application'));
  if (!form || typeof key !== 'string' || !/^[0-9a-f-]{36}$/.test(key) || !application) {
    return refuse(400, 'application_invalid');
  }
  const file = form.get('resume');
  if (!(file instanceof Blob) || file.size > mostBytes) return refuse(400, 'resume_invalid');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = resumeTypeOf(bytes);
  if (!type) return refuse(400, 'resume_invalid');

  try {
    const saved = await services.newApplication(key, { ...application, resume_type: type });
    await services.store(saved.id, saved.resume_type, bytes);
    await services.resumeStored(saved.id);
    return Response.json({ number: saved.number });
  } catch (problem) {
    const word = wordOf(problem);
    return word ? refuse(400, word) : refuse(500, 'unknown');
  }
}

function read(text: unknown): Record<string, unknown> | undefined {
  if (typeof text !== 'string') return undefined;
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === 'object' && value !== null
      ? (value as Record<string, unknown>)
      : undefined;
  } catch {
    return undefined;
  }
}
