import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

/**
 * Leads back to the page of an exchange when a step of it is over. `Redirect` would put the same page on top a
 * second time, and then Back shows it again.
 */
export function ToExchange({ id }: { id: string }) {
  useFocusEffect(useCallback(() => router.dismissTo(`/exchanges/${id}`), [id]));
  return null;
}
