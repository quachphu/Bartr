import { refuse, wordOf } from '../_shared/answers.ts';
import { cleanJpeg } from '../_shared/clean-jpeg.ts';

const mostBytes = 5_000_000;
const isId = (value: unknown): value is string =>
  typeof value === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value);

type Photo = { id: string; item_id: string | null; is_mine: boolean; taken_at: string };
type Dependencies = {
  studentOf: (request: Request) => Promise<string | null>;
  /** These three throw the short word of the database. */
  newPhoto: (student: string, exchange: string, item: string) => Promise<string>;
  photoStored: (photo: string) => Promise<void>;
  photos: (student: string, exchange: string) => Promise<Photo[]>;
  store: (photo: string, bytes: Uint8Array) => Promise<void>;
  /** Links that only work for some minutes, in the same order. */
  shortLinks: (photos: string[]) => Promise<(string | null)[]>;
};

/**
 * The photos of both items at the handoff. Only the two students of an exchange can add and see them.
 * A JPEG with `?exchange=…&item=…` adds a photo. `{ "exchange": … }` shows all of them.
 */
export async function handleExchangePhoto(
  request: Request,
  services: Dependencies,
): Promise<Response> {
  if (request.method !== 'POST') return refuse(405, 'use_post');
  const student = await services.studentOf(request);
  if (!student) return refuse(401, 'signed_out');
  try {
    return request.headers.get('content-type')?.includes('application/json')
      ? await show(request, student, services)
      : await add(request, student, services);
  } catch (problem) {
    const word = wordOf(problem);
    return word ? refuse(400, word) : refuse(500, 'unknown');
  }
}

async function show(request: Request, student: string, services: Dependencies): Promise<Response> {
  const body = (await request.json().catch(() => null)) as { exchange?: unknown } | null;
  if (!isId(body?.exchange)) return refuse(400, 'not_found');
  const photos = await services.photos(student, body.exchange);
  const links = photos.length > 0 ? await services.shortLinks(photos.map(({ id }) => id)) : [];
  return Response.json({ photos: photos.map((photo, index) => ({ ...photo, url: links[index] })) });
}

async function add(request: Request, student: string, services: Dependencies): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const exchange = searchParams.get('exchange');
  const item = searchParams.get('item');
  if (!isId(exchange) || !isId(item)) return refuse(400, 'not_found');

  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > mostBytes) return refuse(413, 'photo_too_large');
  const picture = cleanJpeg(bytes);
  if (!picture) return refuse(400, 'photo_invalid');

  const photo = await services.newPhoto(student, exchange, item);
  await services.store(photo, picture);
  await services.photoStored(photo);
  return Response.json({ id: photo });
}
