import type { QueryClient } from '@tanstack/react-query';
import type { Href } from 'expo-router';

import { meQuery } from './queries';
import { isTourFinished } from './tour-memory';

/**
 * The first screen after the app opens. Everybody sees the tour once. A lost connection must not
 * lock a student out of the app, so then Home opens and explains it there.
 */
export async function findStartPlace(client: QueryClient): Promise<Href> {
  const me = await client.fetchQuery(meQuery).catch(() => 'problem' as const);
  if (me === 'problem') return '/home';
  if (me?.state === 'active') return me.new_policies.length > 0 ? '/policies/new' : '/home';
  if (me?.state === 'promises') return '/join/promises';
  return (await isTourFinished()) ? '/home' : '/welcome';
}
