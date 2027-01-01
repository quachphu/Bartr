import { launchImageLibraryAsync } from 'expo-image-picker';

/** Opens the photos of the phone. BARTR sees only the chosen ones, and asks for no permission. */
export async function pickPhotos(most: number): Promise<string[]> {
  const result = await launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: most > 1,
    selectionLimit: most,
    orderedSelection: true,
    exif: false,
    quality: 1,
  });
  return result.canceled ? [] : result.assets.slice(0, most).map(({ uri }) => uri);
}
