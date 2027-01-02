import assert from 'node:assert/strict';
import { test } from 'node:test';

import { handleExchangePhoto } from '../exchange-photos/handler.ts';
import { asText, jpeg, secret } from './jpeg.ts';

const exchange = 'e0000000-0000-4000-8000-000000000001';
const item = 'b0000000-0000-4000-8000-000000000001';
const address = 'https://example.com/exchange-photos';
const photoOf = (query: string, body: Uint8Array | string = jpeg({ hidden: true })) =>
  new Request(`${address}?${query}`, { method: 'POST', body: body as BodyInit });
const look = (body: string) =>
  new Request(address, { method: 'POST', headers: { 'content-type': 'application/json' }, body });

function setup(changes: Partial<Parameters<typeof handleExchangePhoto>[1]> = {}) {
  const log: string[] = [];
  const files = new Map<string, Uint8Array>();
  const handle = (request: Request) =>
    handleExchangePhoto(request, {
      studentOf: async () => 'maya',
      newPhoto: async (student, place) => (
        log.push(`new ${[student, ...Object.values(place)].join(' ')}`),
        'photo-1'
      ),
      store: async (photo, bytes) => void files.set(photo, bytes),
      photoStored: async (photo) => void log.push(`stored ${photo}`),
      photos: async () => [{ id: 'photo-1', item_id: item, is_mine: true, taken_at: 'now' }],
      shortLinks: async (photos) => photos.map((photo) => `https://files/${photo}?token=1`),
      ...changes,
    });
  return { log, files, handle };
}
const errorOf = async (response: Response) => [
  response.status,
  ((await response.json()) as { error: string }).error,
];

test('a photo of the handoff is cleaned and stored for one item of one exchange', async () => {
  const { log, files, handle } = setup();
  const response = await handle(photoOf(`exchange=${exchange}&item=${item}`));
  assert.deepEqual(await response.json(), { id: 'photo-1' });
  assert.deepEqual(log, [`new maya ${exchange} ${item}`, 'stored photo-1']);
  assert.ok(!asText(files.get('photo-1')!).includes(secret));
});

test('a photo for our team belongs to a case', async () => {
  const { log, handle } = setup();
  await handle(photoOf(`case=${exchange}`));
  assert.deepEqual(log, [`new maya ${exchange}`, 'stored photo-1']);
  const asked: object[] = [];
  const { handle: show } = setup({ photos: async (_, place) => (asked.push(place), []) });
  await show(look(JSON.stringify({ case: exchange })));
  assert.deepEqual(asked, [{ case: exchange }]);
});

test('the two students see the photos through links that end soon', async () => {
  const answer = await setup().handle(look(JSON.stringify({ exchange })));
  assert.deepEqual(await answer.json(), {
    photos: [
      {
        ...{ id: 'photo-1', item_id: item, is_mine: true, taken_at: 'now' },
        url: 'https://files/photo-1?token=1',
      },
    ],
  });
});

test('a guest, another student and broken requests are refused', async () => {
  const guest = setup({ studentOf: async () => null });
  assert.deepEqual(await errorOf(await guest.handle(look('{}'))), [401, 'signed_out']);
  const stranger = setup({
    photos: async () => Promise.reject(new Error('not_found')),
    newPhoto: async () => Promise.reject(new Error('not_found')),
  });
  assert.deepEqual(await errorOf(await stranger.handle(look(JSON.stringify({ exchange })))), [
    400,
    'not_found',
  ]);
  const { log, files, handle } = setup();
  assert.deepEqual(await errorOf(await handle(look('nonsense'))), [400, 'not_found']);
  assert.deepEqual(await errorOf(await handle(photoOf('exchange=1&item=2'))), [400, 'not_found']);
  const rightPlace = `exchange=${exchange}&item=${item}`;
  assert.deepEqual(await errorOf(await handle(photoOf(rightPlace, 'hello'))), [
    400,
    'photo_invalid',
  ]);
  assert.deepEqual(
    await errorOf(await stranger.handle(photoOf(rightPlace))),
    [400, 'not_found'],
    'the word of the database',
  );
  assert.deepEqual([...log, ...files.keys()], []);
});

test('a problem of the database stays a secret of the server', async () => {
  const { handle } = setup({ photos: async () => Promise.reject(new Error('column x')) });
  assert.deepEqual(await errorOf(await handle(look(JSON.stringify({ exchange })))), [
    500,
    'unknown',
  ]);
});
