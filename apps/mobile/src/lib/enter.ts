import { router, type Href } from 'expo-router';

/** Opens a new part of the app. Back does not return to a finished form. */
export function enter(place: Href): void {
  if (router.canDismiss()) router.dismissAll();
  router.replace(place);
}
