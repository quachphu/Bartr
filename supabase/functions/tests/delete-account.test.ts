import assert from 'node:assert/strict';
import { test } from 'node:test';

import { handleDeleteAccount } from '../delete-account/handler.ts';

const ask = (body: unknown) =>
  new Request('https://example.com/delete-account', { method: 'POST', body: JSON.stringify(body) });

function setup(changes: Partial<Parameters<typeof handleDeleteAccount>[1]> = {}) {
  const log: string[] = [];
  const handle = (request: Request) =>
    handleDeleteAccount(request, {
      whoIs: async () => ({ id: 'maya', email: 'maya@example.edu' }),
      isRightCode: async (email, code) => (log.push(`code ${email} ${code}`), code === '123456'),
      leave: async (student, why) => void log.push(`leave ${student} ${why.join(',')}`),
      deleteUser: async (student) => void log.push(`delete ${student}`),
      ...changes,
    });
  return { log, handle };
}
const answerOf = async (response: Response) => [
  response.status,
  ((await response.json()) as { error?: string }).error,
];

test('the right code deletes the account, after the database agreed', async () => {
  const { log, handle } = setup();
  const response = await handle(ask({ code: '123456', why: ['moving', 7] }));
  assert.deepEqual(await response.json(), { deleted: true });
  assert.deepEqual(log, ['code maya@example.edu 123456', 'leave maya moving', 'delete maya']);
});

test('a wrong code deletes nothing', async () => {
  const { log, handle } = setup();
  assert.deepEqual(await answerOf(await handle(ask({ code: '000000' }))), [400, 'wrong_code']);
  assert.deepEqual(await answerOf(await handle(ask({ code: 'abc' }))), [400, 'wrong_code']);
  assert.deepEqual(await answerOf(await handle(ask({}))), [400, 'wrong_code']);
  assert.deepEqual(log, ['code maya@example.edu 000000']);
});

test('an open exchange stops it', async () => {
  const { log, handle } = setup({ leave: async () => Promise.reject(new Error('exchanges_open')) });
  assert.deepEqual(await answerOf(await handle(ask({ code: '123456' }))), [400, 'exchanges_open']);
  assert.ok(!log.some((line) => line.startsWith('delete')));
});

test('a guest is refused, and a problem of the server stays secret', async () => {
  const guest = setup({ whoIs: async () => null });
  assert.deepEqual(await answerOf(await guest.handle(ask({ code: '123456' }))), [
    401,
    'signed_out',
  ]);
  const broken = setup({ deleteUser: async () => Promise.reject(new Error('pg: 42P01')) });
  assert.deepEqual(await answerOf(await broken.handle(ask({ code: '123456' }))), [500, 'unknown']);
});
