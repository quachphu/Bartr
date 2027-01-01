import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';

const longestSide = 1600;

/**
 * Draws the photo again, smaller. The new file has only the picture: no place, no time, no phone name.
 * Our server removes hidden data again, because a changed app could send anything.
 */
export async function smallPicture(uri: string) {
  const original = await ImageManipulator.manipulate(uri).renderAsync();
  const context = ImageManipulator.manipulate(uri);
  if (Math.max(original.width, original.height) > longestSide) {
    context.resize(
      original.width > original.height ? { width: longestSide } : { height: longestSide },
    );
  }
  const picture = await context.renderAsync();
  return picture.saveAsync({
    compress: 0.8,
    format: SaveFormat.JPEG,
    base64: Platform.OS === 'web',
  });
}
