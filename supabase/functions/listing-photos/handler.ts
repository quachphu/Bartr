import { refuse, wordOf } from '../_shared/answers.ts';
import { cleanJpeg } from '../_shared/clean-jpeg.ts';

const mostBytes = 5_000_000;

type Dependencies = {
  studentOf: (request: Request) => Promise<string | null>;
  /** Saves a new name for the file. It throws the short word of the database. */
  newPhoto: (student: string) => Promise<string>;
  store: (photo: string, bytes: Uint8Array) => Promise<void>;
  photoStored: (photo: string) => Promise<void>;
  photosToDelete: () => Promise<string[]>;
  removeFiles: (photos: string[]) => Promise<void>;
  photosDeleted: (photos: string[]) => Promise<void>;
  /** Work that the student does not wait for. */
  afterAnswer: (work: Promise<unknown>) => void;
};

/** Takes one photo of an item, removes hidden data and stores it. The phone sends the id when it publishes. */
export async function handleListingPhoto(
  request: Request,
  services: Dependencies,
): Promise<Response> {
  if (request.method !== 'POST') return refuse(405, 'use_post');
  const student = await services.studentOf(request);
  if (!student) return refuse(401, 'signed_out');

  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > mostBytes) return refuse(413, 'photo_too_large');
  const picture = cleanJpeg(bytes);
  if (!picture) return refuse(400, 'photo_invalid');

  let photo: string;
  try {
    photo = await services.newPhoto(student);
  } catch (problem) {
    const word = wordOf(problem);
    return word ? refuse(400, word) : refuse(500, 'unknown');
  }
  try {
    await services.store(photo, picture);
    await services.photoStored(photo);
  } catch {
    return refuse(500, 'unknown');
  }

  services.afterAnswer(deleteOldPhotos(services));
  return Response.json({ id: photo });
}

/** If this stops half way, the next photo starts it again. Deleting a file twice is fine. */
async function deleteOldPhotos(services: Dependencies): Promise<void> {
  try {
    const photos = await services.photosToDelete();
    if (photos.length === 0) return;
    await services.removeFiles(photos);
    await services.photosDeleted(photos);
  } catch {
    console.error('Old photos were not deleted. The next photo tries again.');
  }
}
