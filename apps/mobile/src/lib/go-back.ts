import { router } from 'expo-router';

/** One step back. A screen that was opened by a link has no step before it, so it goes to the start. */
export function goBack(): void {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
