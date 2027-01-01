import assert from 'node:assert/strict';
import { test } from 'node:test';

import { handleListingPhoto } from '../listing-photos/handler.ts';
import { asText, jpeg, secret } from './jpeg.ts';

const send = (body: Uint8Array | string = jpeg({ hidden: true }), method = 'POST') =>
  new Request('https://example.com/listing-photos', {
    method,
    ...(method === 'POST' && { body: body as BodyInit }),
  });

function setup(changes: Partial<Parameters<typeof handleListingPhoto>[1]> = {}) {
  const log: string[] = [];
  const files = new Map<string, Uint8Array>();
  const later: Promise<unknown>[] = [];
  const handle = (request: Request) =>
    handleListingPhoto(request, {
      studentOf: async () => 'maya',
      newPhoto: async (student) => (log.push(`new for ${student}`), 'photo-1'),
      store: async (photo, bytes) => void files.set(photo, bytes),
      photoStored: async (photo) => void log.push(`stored ${photo}`),
      photosToDelete: async () => [],
      removeFiles: async (photos) => void log.push(`remove ${photos.join()}`),
      photosDeleted: async (photos) => void log.push(`deleted ${photos.join()}`),
      afterAnswer: (work) => void later.push(work),
      ...changes,
    });
  return { log, files, later, handle };
}

const errorOf = async (response: Response) => [
  response.status,
  ((await response.json()) as { error: string }).error,
];

test('a photo is cleaned, stored and then marked as stored', async () => {
  const { log, files, handle } = setup();

  const response = await handle(send());

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { id: 'photo-1' });
  assert.deepEqual(log, ['new for maya', 'stored photo-1']);
  assert.ok(!asText(files.get('photo-1') ?? new Uint8Array()).includes(secret));
});

test('a guest, a wrong file and a file that is too large are refused before anything is saved', async () => {
  const guest = setup({ studentOf: async () => null });
  assert.deepEqual(await errorOf(await guest.handle(send())), [401, 'signed_out']);
  const { log, handle } = setup();
  assert.deepEqual(await errorOf(await handle(send('hello'))), [400, 'photo_invalid']);
  assert.deepEqual(await errorOf(await handle(send(new Uint8Array(5_000_001)))), [
    413,
    'photo_too_large',
  ]);
  assert.equal((await handle(send('', 'GET'))).status, 405);
  assert.deepEqual([...log, ...guest.log], []);
});

test('the short word of the database reaches the phone', async () => {
  const { files, handle } = setup({
    newPhoto: async () => Promise.reject(new Error('too_many_photos')),
  });
  assert.deepEqual(await errorOf(await handle(send())), [400, 'too_many_photos']);
  assert.equal(files.size, 0);
});

test('a problem of the storage never looks like success, and tells no details', async () => {
  const { log, handle } = setup({
    store: async () => Promise.reject(new Error('Bucket is at secret-host')),
  });
  assert.deepEqual(await errorOf(await handle(send())), [500, 'unknown']);
  assert.ok(!log.includes('stored photo-1'));
});

test('old photos are deleted after the answer: first the files, then the note', async () => {
  const { log, later, handle } = setup({ photosToDelete: async () => ['old-1', 'old-2'] });
  await handle(send());
  await Promise.all(later);
  assert.deepEqual(log.slice(2), ['remove old-1,old-2', 'deleted old-1,old-2']);
});

test('a problem while deleting old photos does not lose the new one', async () => {
  const { later, handle } = setup({
    photosToDelete: async () => Promise.reject(new Error('down')),
  });
  assert.equal((await handle(send())).status, 200);
  await assert.doesNotReject(Promise.all(later));
});
