import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import { sendCasePhoto, sendExchangePhoto } from './backend';
import { pickPhotos, takePhoto } from './pick-photos';
import { smallPicture } from './small-picture';

/** A new, small picture without hidden details, such as the place. Nothing stays on this phone. */
async function bytesOf(photo: string): Promise<ArrayBuffer> {
  const { uri } = await smallPicture(photo);
  return Platform.OS === 'web'
    ? await (await fetch(uri)).arrayBuffer()
    : (await new File(uri).bytes()).buffer;
}

/** Takes a photo at the handoff and sends it. */
export async function photographItem(
  exchange: string,
  item: string,
): Promise<'off' | 'done' | null> {
  const photo = await takePhoto();
  if (photo === null || photo === 'off') return photo;
  await sendExchangePhoto(exchange, item, await bytesOf(photo.uri));
  return 'done';
}

/** Chooses a picture or a screenshot for our team and sends it. */
export async function addCasePhoto(id: string): Promise<boolean> {
  const [photo] = await pickPhotos(1);
  if (!photo) return false;
  await sendCasePhoto(id, await bytesOf(photo));
  return true;
}
