import { refuse, wordOf } from '../_shared/answers.ts';
import { cleanJpeg } from '../_shared/clean-jpeg.ts';

const parts = ['front', 'back', 'label'] as const;
export type Photos = { readonly [part in (typeof parts)[number]]?: string };
export type Choices = {
  readonly types: readonly string[];
  readonly colors: readonly string[];
  readonly materials: readonly string[];
};
export type Question = { readonly photos: Photos; readonly choices: Choices };
export type Used = { readonly inputTokens: number; readonly outputTokens: number };
export type Draft = {
  readonly [field in 'title' | 'type' | 'color' | 'description' | 'size' | 'brand' | 'material']:
    string | null;
};

type Dependencies = {
  studentOf: (request: Request) => Promise<string | null>;
  /** Checks the switch, the permission and the limits. It throws the short word of the database. */
  start: (student: string, key: string) => Promise<{ draft: unknown; choices: Choices }>;
  askAi: (question: Question) => Promise<{ answer: unknown } & Used>;
  finish: (
    student: string,
    key: string,
    outcome: 'done' | 'failed',
    draft: Draft | null,
    used: Used,
  ) => Promise<void>;
};

/** Photos in, a first draft out. We do not keep these photos. */
export async function handleListingDraft(
  request: Request,
  { studentOf, start, askAi, finish }: Dependencies,
): Promise<Response> {
  if (request.method !== 'POST') return refuse(405, 'use_post');
  const student = await studentOf(request);
  if (!student) return refuse(401, 'signed_out');

  const body: unknown = await request.json().catch(() => null);
  const key = isObject(body) && typeof body.key === 'string' ? body.key : '';
  const photos = cleanPhotos(isObject(body) ? body.photos : null);
  if (!photos || !/^[0-9a-f-]{36}$/.test(key)) return refuse(400, 'photo_invalid');

  let started: Awaited<ReturnType<typeof start>>;
  try {
    started = await start(student, key);
  } catch (problem) {
    const word = wordOf(problem);
    return word ? refuse(400, word) : refuse(500, 'unknown');
  }
  if (started.draft) return Response.json({ draft: started.draft });

  let used: Used = { inputTokens: 0, outputTokens: 0 };
  try {
    const { answer, ...tokens } = await askAi({ photos, choices: started.choices });
    used = tokens;
    if (!isObject(answer) || answer.shows !== 'one_item') {
      await finish(student, key, 'failed', null, used);
      return refuse(422, 'no_single_item');
    }
    const draft = checkedDraft(answer, started.choices, photos.label !== undefined);
    await finish(student, key, 'done', draft, used);
    return Response.json({ draft });
  } catch {
    // Without this note the same key stays busy for a minute. The student has the normal form already.
    await finish(student, key, 'failed', null, used).catch(() => undefined);
    return refuse(503, 'ai_failed');
  }
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Every photo without hidden data. Null if one of them is wrong or the front is missing. */
function cleanPhotos(sent: unknown): Photos | null {
  if (!isObject(sent) || typeof sent.front !== 'string') return null;
  const photos: { [part in (typeof parts)[number]]?: string } = {};
  for (const [name, value] of Object.entries(sent)) {
    const part = parts.find((known) => known === name);
    const clean = part && typeof value === 'string' ? cleanBase64(value) : null;
    if (!part || !clean) return null;
    photos[part] = clean;
  }
  return photos;
}

function cleanBase64(text: string): string | null {
  // 1.5 MB is far more than our app sends: it makes the photos small first.
  if (text.length > 2_000_000) return null;
  try {
    const clean = cleanJpeg(Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0)));
    return clean && btoa(Array.from(clean, (byte) => String.fromCharCode(byte)).join(''));
  } catch {
    return null;
  }
}

/** The answer is only text for a form. What is not in our lists or too long becomes empty. */
function checkedDraft(answer: Record<string, unknown>, choices: Choices, hasLabel: boolean): Draft {
  const words = (value: unknown, most: number) => {
    const text = typeof value === 'string' ? value.trim() : '';
    return text !== '' && text.length <= most ? text : null;
  };
  const oneOf = (value: unknown, list: readonly string[]) =>
    list.find((choice) => choice === value) ?? null;
  const size = words(answer.size, 12);
  return {
    title: words(answer.title, 60),
    type: oneOf(answer.type, choices.types),
    color: oneOf(answer.color, choices.colors),
    description: words(answer.description, 500),
    // Only the label can say these. Without its photo, any answer is a guess.
    size: hasLabel && size && /^[A-Za-z0-9][A-Za-z0-9 ./-]*$/.test(size) ? size : null,
    brand: hasLabel ? words(answer.brand, 40) : null,
    material: hasLabel ? oneOf(answer.material, choices.materials) : null,
  };
}
