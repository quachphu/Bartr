import Constants from 'expo-constants';
import { Platform } from 'react-native';

import type { Start } from './backend';

const partsOf = (version: string) => version.split('.').map(Number);

/** Compares "1.9.0" with "1.10.0" as numbers. A build without a version is never too old. */
export function isOlder(mine: string, oldest: string): boolean {
  if (!mine) return false;
  const [own, needed] = [partsOf(mine), partsOf(oldest)];
  const place = [0, 1, 2].find((part) => (own[part] ?? 0) !== (needed[part] ?? 0));
  return place !== undefined && (own[place] ?? 0) < (needed[place] ?? 0);
}

/** Null while this version of the app may still be used. */
export function neededUpdate({ apps }: Start): { storeUrl: string | null } | null {
  // The app in a browser is only for our tests.
  const rule = apps[Platform.OS === 'android' ? 'android' : 'ios'];
  const mine = Constants.expoConfig?.version ?? '';
  return isOlder(mine, rule.oldest) ? { storeUrl: rule.store_url } : null;
}
