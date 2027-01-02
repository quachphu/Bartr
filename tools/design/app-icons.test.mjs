// The stores refuse an app without an icon, or with a see-through one. The pictures come from make-app-icons.mjs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import sharp from 'sharp';

import { color } from '../../packages/design-tokens/src/index.ts';
import { pictures } from './make-app-icons.mjs';

const mobile = new URL('../../apps/mobile/', import.meta.url).pathname;
const { expo } = JSON.parse(readFileSync(`${mobile}app.json`, 'utf8'));
const splash = expo.plugins.find(([name]) => name === 'expo-splash-screen')?.[1];

test('the app names a picture for the icon, for Android and for the start', () => {
  assert.equal(expo.icon, './assets/app/icon.png');
  assert.deepEqual(expo.android?.adaptiveIcon, {
    foregroundImage: './assets/app/android-front.png',
    monochromeImage: './assets/app/android-one-color.png',
    backgroundColor: color.light.bgCamera,
  });
  assert.equal(splash?.image, './assets/app/start-light.png');
  assert.equal(splash?.backgroundColor, color.light.bgPrimary);
  assert.deepEqual(splash?.dark, {
    image: './assets/app/start-dark.png',
    backgroundColor: color.dark.bgPrimary,
  });
});

test('each picture is the one that the script draws', async () => {
  for (const [name, draw] of Object.entries(pictures)) {
    const pixels = (picture) => sharp(picture).ensureAlpha().raw().toBuffer();
    const [saved, drawn] = await Promise.all([
      pixels(`${mobile}assets/app/${name}.png`),
      draw().then(pixels),
    ]);
    assert.equal(saved.length, drawn.length, `${name} has another size`);
    // Another computer can round the edge of a curve a little differently.
    const far = saved.reduce((count, value, at) => count + (Math.abs(value - drawn[at]) > 24), 0);
    assert.ok(
      far < saved.length / 1000,
      `please run node tools/design/make-app-icons.mjs (${name})`,
    );
  }
});

test('the store icon is 1024 wide and has no see-through part', async () => {
  const icon = sharp(`${mobile}assets/app/icon.png`);
  const { width, height, hasAlpha } = await icon.metadata();
  assert.deepEqual({ width, height, hasAlpha }, { width: 1024, height: 1024, hasAlpha: false });
});

test('Android may cut a circle out of the icon, and nothing of the B is lost', async () => {
  for (const name of ['android-front', 'android-one-color']) {
    const { data, info } = await sharp(`${mobile}assets/app/${name}.png`)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const middle = info.width / 2;
    // Android keeps a circle of 66 from 108 units.
    const safe = (info.width * 33) / 108;
    for (let at = 3; at < data.length; at += 4) {
      if (data[at] < 8) continue;
      const pixel = (at - 3) / 4;
      const distance = Math.hypot(
        (pixel % info.width) - middle,
        Math.floor(pixel / info.width) - middle,
      );
      assert.ok(distance <= safe, `${name}: a part is outside of the circle`);
    }
  }
});
