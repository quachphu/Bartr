import type { QueryClient } from '@tanstack/react-query';

import { deleteAllDrafts } from './draft-store';
import { forgetSearches } from './recent-searches';
import { logOut, logOutEverywhere } from './sign-in';

/** The next person on this phone must not see anything of this student. */
export async function forgetPhone(client: QueryClient, everywhere = false): Promise<void> {
  await (everywhere ? logOutEverywhere() : logOut());
  client.clear();
  deleteAllDrafts();
  forgetSearches();
}
