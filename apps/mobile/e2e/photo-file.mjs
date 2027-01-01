import { openAsBlob } from 'node:fs';

/** One of the example photos, as a phone would send it. */
export const photoFile = (/** @type {string} */ name) =>
  openAsBlob(`assets/photos/${name}.jpg`, { type: 'image/jpeg' });
