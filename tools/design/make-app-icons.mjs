// Draws the pictures of the phone app from the logo in packages/design-tokens, as in the Figma component "App icon".
// Run it after the logo changes: node tools/design/make-app-icons.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

import sharp from 'sharp';

import { color, logo } from '../../packages/design-tokens/src/index.ts';

const size = 1024;
// The first three parts of the logo are the "B", 29.12 by 32. The last one is the word BARTR.
const mark = { width: 29.12, height: 32, paths: logo.paths.slice(0, 3) };

/** @param {{ height: number, paint: (name: 'textPrimary' | 'markGold') => string, back?: string }} look */
function draw({ height, paint, back }) {
  const scale = height / mark.height;
  const move = [(size - mark.width * scale) / 2, (size - height) / 2].join(' ');
  const parts = mark.paths.map(({ d, color: name }) => `<path d="${d}" fill="${paint(name)}"/>`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <g transform="translate(${move}) scale(${scale})">${parts.join('')}</g></svg>`;
  const picture = sharp(Buffer.from(svg));
  return (back ? picture.flatten({ background: back }).removeAlpha() : picture)
    .png({ compressionLevel: 9 })
    .toBuffer();
}

// On the dark ground: a cream bowl, and the gold of the light colors, as in Figma.
const onDark = (name) => (name === 'markGold' ? color.light.markGold : color.light.bgPrimary);
const inFigma = (42 / 72) * size;
// Android cuts a circle out of the picture, so the "B" is smaller.
const inCircle = 430;

export const pictures = {
  icon: () => draw({ height: inFigma, paint: onDark, back: color.light.bgCamera }),
  'android-front': () => draw({ height: inCircle, paint: onDark }),
  'android-one-color': () => draw({ height: inCircle, paint: () => '#FFFFFF' }),
  'start-light': () => draw({ height: 640, paint: (name) => color.light[name] }),
  'start-dark': () => draw({ height: 640, paint: onDark }),
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const folder = new URL('../../apps/mobile/assets/app/', import.meta.url).pathname;
  mkdirSync(folder, { recursive: true });
  for (const [name, make] of Object.entries(pictures)) {
    writeFileSync(`${folder}${name}.png`, await make());
  }
}
