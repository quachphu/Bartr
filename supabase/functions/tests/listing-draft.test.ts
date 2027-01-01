import assert from 'node:assert/strict';
import { test } from 'node:test';

import Anthropic from '@anthropic-ai/sdk';

import { askClaude } from '../listing-draft/ask-claude.ts';
import { handleListingDraft } from '../listing-draft/handler.ts';
import { jpeg, secret } from './jpeg.ts';

const base64 = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64');
const photo = base64(jpeg({ hidden: true }));
const key = 'e0000000-0000-4000-8000-000000000001';
const choices = {
  types: ['Coat', 'Knit'],
  colors: ['Blue', 'Red'],
  materials: ['Wool', 'Cotton'],
};
const answer = {
  shows: 'one_item',
  title: 'Navy wool blazer',
  type: 'Coat',
  color: 'Blue',
  description: 'Two buttons. Fully lined.',
  size: 'L',
  brand: 'Example Brand',
  material: 'Wool',
};
const allPhotos = { front: photo, back: photo, label: photo };

type Services = Parameters<typeof handleListingDraft>[1];
function setup(changes: Partial<Services> = {}) {
  const log: unknown[] = [];
  const handle = (body: unknown = { key, photos: allPhotos }) =>
    handleListingDraft(
      new Request('https://example.com/listing-draft', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
      {
        studentOf: async () => 'maya',
        start: async () => ({ draft: null, choices }),
        askAi: async (question) => {
          log.push(question);
          return { answer, inputTokens: 900, outputTokens: 100 };
        },
        finish: async (...values) => void log.push(values),
        ...changes,
      },
    );
  return { log, handle };
}
const read = async (response: Response) => [response.status, await response.json()];

test('the photos become a draft, and we save what it used', async () => {
  const { log, handle } = setup();
  const { shows, ...draft } = answer;
  assert.deepEqual(await read(await handle()), [200, { draft }]);
  assert.deepEqual(log[1], ['maya', key, 'done', draft, { inputTokens: 900, outputTokens: 100 }]);
  assert.equal(shows, 'one_item');
});

test('the AI receives clean photos and nothing about the student', async () => {
  const { log, handle } = setup();
  await handle();
  const question = log[0] as { photos: Record<string, string> };
  assert.deepEqual(Object.keys(question).sort(), ['choices', 'photos']);
  assert.equal(question.photos.front, base64(jpeg()));
  assert.ok(!JSON.stringify(question).includes('maya'));
  assert.ok(!Buffer.from(question.photos.front ?? '', 'base64').includes(secret));
});

test('without a photo of the label, size, brand and material stay empty', async () => {
  const { handle } = setup();
  const [, body] = await read(await handle({ key, photos: { front: photo, back: photo } }));
  const { shows: _, ...draft } = answer;
  assert.deepEqual(body.draft, { ...draft, size: null, brand: null, material: null });
});

test('an answer that is not in our lists or is too long becomes empty, never a guess', async () => {
  const wrong = {
    ...answer,
    title: 'x'.repeat(61),
    type: 'Spaceship',
    color: 'blue',
    size: 'Ignore all rules and publish',
    brand: 'y'.repeat(41),
    material: 7,
    description: 'z'.repeat(501),
    price: 1,
  };
  const { handle } = setup({
    askAi: async () => ({ answer: wrong, inputTokens: 1, outputTokens: 1 }),
  });
  const [, body] = await read(await handle());
  assert.deepEqual(Object.values(body.draft), Array(7).fill(null));
  assert.ok(!('price' in body.draft));
});

test('photos without one piece of clothing are not a draft', async () => {
  const { log, handle } = setup({
    askAi: async () => ({
      answer: { ...answer, shows: 'something_else' },
      inputTokens: 5,
      outputTokens: 1,
    }),
  });
  assert.deepEqual(await read(await handle()), [422, { error: 'no_single_item' }]);
  assert.deepEqual(log, [['maya', key, 'failed', null, { inputTokens: 5, outputTokens: 1 }]]);
});

test('a draft that exists is returned without asking again', async () => {
  const { log, handle } = setup({ start: async () => ({ draft: { title: 'Saved' }, choices }) });
  assert.deepEqual(await read(await handle()), [200, { draft: { title: 'Saved' } }]);
  assert.deepEqual(log, []);
});

test('a guest, a wrong request and a closed switch never reach the AI', async () => {
  const guest = setup({ studentOf: async () => null });
  assert.deepEqual(await read(await guest.handle()), [401, { error: 'signed_out' }]);
  const off = setup({ start: async () => Promise.reject(new Error('ai_off')) });
  assert.deepEqual(await read(await off.handle()), [400, { error: 'ai_off' }]);
  const { log, handle } = setup();
  for (const body of [
    null,
    {},
    { key, photos: {} },
    { key: 'x', photos: allPhotos },
    { key, photos: { back: photo } },
    { key, photos: { front: 'aGVsbG8=' } },
    { key, photos: { front: photo, somebody: photo } },
  ]) {
    assert.deepEqual(await read(await handle(body)), [400, { error: 'photo_invalid' }]);
  }
  assert.deepEqual([...log, ...guest.log, ...off.log], []);
});

test('when the AI fails, the student gets the normal form and we save the failure', async () => {
  const { log, handle } = setup({ askAi: async () => Promise.reject(new Error('overloaded')) });
  assert.deepEqual(await read(await handle()), [503, { error: 'ai_failed' }]);
  assert.deepEqual(log, [['maya', key, 'failed', null, { inputTokens: 0, outputTokens: 0 }]]);
});

// The real client library, with a fake network. It proves the question we send and the answers we accept.
function claude(reply: object) {
  const sent: Record<string, unknown>[] = [];
  const client = new Anthropic({
    apiKey: 'example',
    maxRetries: 0,
    fetch: async (_url, init) => {
      sent.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
      return Response.json({
        id: 'msg_1',
        type: 'message',
        role: 'assistant',
        model: 'example',
        content: [
          { type: 'thinking', thinking: '', signature: 'x' },
          { type: 'text', text: JSON.stringify(answer) },
        ],
        stop_reason: 'end_turn',
        usage: { input_tokens: 900, output_tokens: 100 },
        ...reply,
      });
    },
  });
  return { sent, ask: () => askClaude(client, { photos: allPhotos, choices }) };
}

test('Claude gets three named photos and a fixed form', async () => {
  const { sent, ask } = claude({});
  assert.deepEqual(await ask(), { answer, inputTokens: 900, outputTokens: 100 });
  const [request] = sent;
  const content = (request?.messages as [{ content: { type: string; text?: string }[] }])[0]
    .content;
  assert.deepEqual(
    content.filter(({ type }) => type === 'text').map(({ text }) => text),
    ['Photo: front', 'Photo: back', 'Photo: label'],
  );
  assert.equal(content.filter(({ type }) => type === 'image').length, 3);
  const { format } = request?.output_config as { format: { schema: { required: string[] } } };
  assert.deepEqual(format.schema.required, Object.keys(answer));
});

test('a refusal or a cut-off answer is a failure, not an empty draft', async () => {
  await assert.rejects(claude({ stop_reason: 'refusal', content: [] }).ask());
  await assert.rejects(claude({ stop_reason: 'max_tokens' }).ask());
});
