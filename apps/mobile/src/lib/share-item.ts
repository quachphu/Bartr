import { itemAddress } from '@bartr/content';
import * as Clipboard from 'expo-clipboard';
import { Platform, Share } from 'react-native';

export const copyItemLink = (id: string) => Clipboard.setStringAsync(itemAddress(id));

/** The phone shows its own list of apps. BARTR never sees which one is chosen. */
export async function shareItem(id: string, title: string): Promise<void> {
  const url = itemAddress(id);
  // An iPhone makes a small picture from a link that stands alone. Android only knows text.
  await Share.share(Platform.OS === 'ios' ? { url } : { title, message: `${title}: ${url}` });
}
