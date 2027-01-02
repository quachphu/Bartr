import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { Platform, useColorScheme } from 'react-native';

/** How BARTR looks on this phone. It stays after a logout, because it says nothing about a student. */
export type Look = { readonly colors: 'phone' | 'light' | 'dark'; readonly stillScreens: boolean };

const key = 'look';
const start: Look = { colors: 'phone', stillScreens: false };

export function lookOf(text: string | null): Look {
  try {
    const { colors, stillScreens } = JSON.parse(text ?? '{}') as Partial<Look>;
    return {
      colors: colors === 'light' || colors === 'dark' ? colors : start.colors,
      stillScreens: stillScreens === true,
    };
  } catch {
    return start;
  }
}

function load(): Look {
  try {
    return lookOf(Platform.OS === 'web' ? localStorage.getItem(key) : SecureStore.getItem(key));
  } catch {
    return start;
  }
}

let look: Look | undefined;
const listeners = new Set<() => void>();
const read = () => (look ??= load());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function changeLook(changes: Partial<Look>): void {
  look = { ...read(), ...changes };
  const text = JSON.stringify(look);
  if (Platform.OS === 'web') localStorage.setItem(key, text);
  else SecureStore.setItem(key, text);
  for (const listener of listeners) listener();
}

export const useLook = () => useSyncExternalStore(subscribe, read);

/** The colors on the screen now: the choice of the student, or else the setting of the phone. */
export function useIsDark(): boolean {
  const ofPhone = useColorScheme();
  const { colors } = useLook();
  return (colors === 'phone' ? ofPhone : colors) === 'dark';
}
