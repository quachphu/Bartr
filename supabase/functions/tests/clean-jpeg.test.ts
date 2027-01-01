import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cleanJpeg } from '../_shared/clean-jpeg.ts';
import { asText, jpeg, secret } from './jpeg.ts';

test('everything that is not the picture is removed', () => {
  const dirty = jpeg({ hidden: true });
  assert.ok(asText(dirty).includes(secret));

  const clean = cleanJpeg(dirty);

  assert.deepEqual(clean, jpeg());
});

test('the colors stay right', () => {
  assert.ok(asText(cleanJpeg(jpeg()) ?? new Uint8Array()).includes('ICC_PROFILE'));
});

test('a file that is not a JPEG, is cut off or is much too large is refused', () => {
  const good = jpeg();
  const cases = {
    empty: new Uint8Array(),
    'a web page': new TextEncoder().encode('<script>alert(1)</script>'),
    'only the start of a JPEG': good.slice(0, 20),
    'no end': good.slice(0, -2),
    'a length that points outside': new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0xff, 0xff, 1]),
    'no size': new Uint8Array([0xff, 0xd8, 0xff, 0xd9]),
    'a picture bomb': jpeg({ width: 60_000, height: 60_000 }),
  };
  for (const [name, bytes] of Object.entries(cases)) assert.equal(cleanJpeg(bytes), null, name);
});
