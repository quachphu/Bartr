import { useSyncExternalStore } from 'react';

import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// What somebody looks for is private, so it stays on this phone, in the locked storage.
const key = 'recent-searches';
const most = 5;

export function addRecent(recent: readonly string[], words: string): readonly string[] {
  const clean = words.trim().toLowerCase().slice(0, 60);
  if (!clean) return recent;
  return [clean, ...recent.filter((other) => other !== clean)].slice(0, most);
}

function load(): readonly string[] {
  try {
    const text = Platform.OS === 'web' ? localStorage.getItem(key) : SecureStore.getItem(key);
    return JSON.parse(text ?? '[]') as string[];
  } catch {
    return [];
  }
}

let recent: readonly string[] | undefined;
const listeners = new Set<() => void>();
const read = () => (recent ??= load());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

function write(next: readonly string[]): void {
  recent = next;
  if (Platform.OS === 'web') localStorage.setItem(key, JSON.stringify(next));
  else SecureStore.setItem(key, JSON.stringify(next));
  for (const listener of listeners) listener();
}

export const useRecentSearches = () => useSyncExternalStore(subscribe, read);
export const rememberSearch = (words: string) => write(addRecent(read(), words));
/** After a logout, or when the student asks for it. */
export const forgetSearches = () => write([]);
