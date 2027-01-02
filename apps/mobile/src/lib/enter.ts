import { router, type Href } from 'expo-router';

/** Opens a new part of the app. Back does not return to a finished form. */
export function enter(place: Href): void {
  if (router.canDismiss()) router.dismissAll();
  router.replace(place);
}

/** After the last step of a form: the result lies on top of the tab where the student started. */
export function finishAt(place: string): void {
  if (router.canDismiss()) router.dismissAll();
  router.push(place as Href);
}
