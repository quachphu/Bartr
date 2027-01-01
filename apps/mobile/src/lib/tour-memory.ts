import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const key = 'tour-finished';

/** Remembers on this phone that the tour is finished, so a guest sees it only once. */
export async function rememberTour(): Promise<void> {
  if (Platform.OS === 'web') localStorage.setItem(key, 'yes');
  else await SecureStore.setItemAsync(key, 'yes');
}

export async function isTourFinished(): Promise<boolean> {
  const value =
    Platform.OS === 'web' ? localStorage.getItem(key) : await SecureStore.getItemAsync(key);
  return value === 'yes';
}
