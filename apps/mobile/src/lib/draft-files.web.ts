import { smallPicture } from './small-picture';

// The browser version is only for quick checks, so a photo is saved as text and no file exists.
const key = 'item-drafts';
const start = 'data:image/jpeg;base64,';

export const readDrafts = () => localStorage.getItem(key);
export const writeDrafts = (text: string) => localStorage.setItem(key, text);
export const keepPhoto = async (uri: string) => `${start}${(await smallPicture(uri)).base64 ?? ''}`;
export const uriOfFile = (name: string) => name;
export const readPhoto = async (name: string) => (await fetch(name)).arrayBuffer();
export const readPhotoText = async (name: string) => name.slice(start.length);
export const deletePhoto = () => undefined;
