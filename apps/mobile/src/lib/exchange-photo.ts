import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import { sendExchangePhoto } from './backend';
import { takePhoto } from './pick-photos';
import { smallPicture } from './small-picture';

/** Takes a photo at the handoff and sends it. Nothing stays on this phone. */
export async function photographItem(
  exchange: string,
  item: string,
): Promise<'off' | 'done' | null> {
  const photo = await takePhoto();
  if (photo === null || photo === 'off') return photo;
  const { uri } = await smallPicture(photo.uri);
  const bytes =
    Platform.OS === 'web'
      ? await (await fetch(uri)).arrayBuffer()
      : (await new File(uri).bytes()).buffer;
  await sendExchangePhoto(exchange, item, bytes);
  return 'done';
}
