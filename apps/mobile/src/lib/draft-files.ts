import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';

import { smallPicture } from './small-picture';

const folder = new Directory(Paths.document, 'drafts');
const list = new File(folder, 'drafts.json');
const ready = () => folder.create({ idempotent: true, intermediates: true });

/** The saved drafts as text. Null when there are none or the file cannot be read. */
export function readDrafts(): string | null {
  try {
    return list.exists ? list.textSync() : null;
  } catch {
    return null;
  }
}

export function writeDrafts(text: string): void {
  ready();
  list.writeSync(text);
}

/** Makes a small copy for the draft and returns its name. The folder moves when the app is updated, so we never save a full path. */
export async function keepPhoto(uri: string): Promise<string> {
  ready();
  const picture = await smallPicture(uri);
  const name = `${randomUUID()}.jpg`;
  await new File(picture.uri).move(new File(folder, name));
  return name;
}

export const uriOfFile = (name: string) => new File(folder, name).uri;
export const readPhoto = async (name: string): Promise<ArrayBuffer> =>
  (await new File(folder, name).bytes()).buffer;
export const readPhotoText = (name: string) => new File(folder, name).base64();

export function deletePhoto(name: string): void {
  const file = new File(folder, name);
  if (file.exists) file.delete();
}
