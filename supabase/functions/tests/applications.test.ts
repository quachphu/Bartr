import assert from 'node:assert/strict';
import { test } from 'node:test';

import { handleApplication, resumeTypeOf } from '../applications/handler.ts';

const bytes = (text: string) => new TextEncoder().encode(text);
const pdf = bytes('%PDF-1.7 a resume');
const docx = bytes('PK\u0003\u0004 [Content_Types].xml word/document.xml');
const key = '00000000-0000-4000-8000-000000000001';

const formOf = (file: Uint8Array | null, sentKey = key) => {
  const form = new FormData();
  form.set('key', sentKey);
  form.set('application', JSON.stringify({ role: 'engineer', first_name: 'Alex' }));
  if (file) form.set('resume', new Blob([file as BlobPart]), 'my resume.pdf');
  return form;
};
const sent = (form: FormData) =>
  new Request('https://example.com/applications', { method: 'POST', body: form });

function setup(changes: Partial<Parameters<typeof handleApplication>[1]> = {}) {
  const log: string[] = [];
  const handle = (request: Request) =>
    handleApplication(request, {
      newApplication: async (one, application) => (
        log.push(`new ${one} ${String(application.role)} ${String(application.resume_type)}`),
        {
          id: 'id-1',
          number: 'A-1001',
          resume_type: application.resume_type === 'docx' ? 'docx' : 'pdf',
        }
      ),
      store: async (id, type) => void log.push(`store ${id}.${type}`),
      resumeStored: async (id) => void log.push(`stored ${id}`),
      ...changes,
    });
  return { log, handle };
}
const answerOf = async (response: Response) => [response.status, await response.json()];

test('an application is saved first, then its resume', async () => {
  const { log, handle } = setup();
  assert.deepEqual(await answerOf(await handle(sent(formOf(pdf)))), [200, { number: 'A-1001' }]);
  assert.deepEqual(log, [`new ${key} engineer pdf`, 'store id-1.pdf', 'stored id-1']);
});

test('only a real PDF or Word file is a resume, whatever its name says', () => {
  assert.equal(resumeTypeOf(pdf), 'pdf');
  assert.equal(resumeTypeOf(docx), 'docx');
  assert.equal(resumeTypeOf(bytes('MZ a program')), undefined);
  assert.equal(resumeTypeOf(bytes('PK\u0003\u0004 just a zip')), undefined);
  // Word can hide a small program in a file. Nobody needs that in a resume.
  assert.equal(
    resumeTypeOf(bytes('PK\u0003\u0004 word/document.xml word/vbaProject.bin')),
    undefined,
  );
});

test('a wrong, missing or large file stops before anything is saved', async () => {
  const { log, handle } = setup();
  for (const file of [bytes('MZ'), null, new Uint8Array(4_000_001).fill(37)]) {
    assert.deepEqual(await answerOf(await handle(sent(formOf(file)))), [
      400,
      { error: 'resume_invalid' },
    ]);
  }
  assert.deepEqual(log, []);
});

test('nonsense gets a short word and no details', async () => {
  const { handle } = setup();
  const get = new Request('https://example.com/applications');
  assert.deepEqual(await answerOf(await handle(get)), [405, { error: 'use_post' }]);
  const text = new Request('https://example.com/applications', { method: 'POST', body: 'hello' });
  assert.deepEqual(await answerOf(await handle(text)), [400, { error: 'application_invalid' }]);
  assert.deepEqual(await answerOf(await handle(sent(formOf(pdf, 'not a key')))), [
    400,
    { error: 'application_invalid' },
  ]);
});

test('the reason of the database comes back, and a broken storage does not say "sent"', async () => {
  const tooMany = setup({
    newApplication: () => Promise.reject(new Error('too_many_applications')),
  });
  assert.deepEqual(await answerOf(await tooMany.handle(sent(formOf(pdf)))), [
    400,
    { error: 'too_many_applications' },
  ]);
  const broken = setup({ store: () => Promise.reject(new Error('disk 7 is full')) });
  assert.deepEqual(await answerOf(await broken.handle(sent(formOf(pdf)))), [
    500,
    { error: 'unknown' },
  ]);
  assert.ok(!broken.log.includes('stored id-1'));
});
