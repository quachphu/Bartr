import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';

/** The phone asks where the file goes. Our own copy is deleted right after. */
export async function shareFile(name: string, text: string): Promise<void> {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.writeSync(text);
  try {
    await shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: name });
  } finally {
    file.delete();
  }
}
