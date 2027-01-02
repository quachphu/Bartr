import {
  launchCameraAsync,
  launchImageLibraryAsync,
  requestCameraPermissionsAsync,
} from 'expo-image-picker';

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

/** One new photo from the camera of the phone. "off" when the camera is not allowed. */
export async function takePhoto(): Promise<{ uri: string } | 'off' | null> {
  const { granted } = await requestCameraPermissionsAsync();
  if (!granted) return 'off';
  const result = await launchCameraAsync({ mediaTypes: ['images'], exif: false, quality: 1 });
  return result.canceled ? null : { uri: result.assets[0]!.uri };
}
