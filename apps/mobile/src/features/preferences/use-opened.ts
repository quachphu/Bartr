import { useLocalSearchParams } from 'expo-router';

import type { Opened } from './steps';

/** Reads from the address if the student is in the first setup or changes one answer. */
export const useOpened = (): Opened =>
  useLocalSearchParams<{ opened?: string }>().opened === 'change' ? 'change' : 'setup';
