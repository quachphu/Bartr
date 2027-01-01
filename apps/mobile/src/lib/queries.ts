import { QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  BackendError,
  getCampusPlaces,
  getMe,
  getPreferences,
  getStart,
  savePreferences,
  type Answers,
  type Me,
} from './backend';
import { isLoggedIn } from './sign-in';

export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        networkMode: 'always',
        // Only a lost connection is worth a second try. Every other answer stays the same.
        retry: (count, problem) =>
          count < 1 && problem instanceof BackendError && problem.code === 'offline',
      },
      mutations: { networkMode: 'always' },
    },
  });

export const startQuery = { queryKey: ['start'], queryFn: getStart } as const;
/** Null is a guest. */
export const meQuery = {
  queryKey: ['me'],
  queryFn: async (): Promise<Me | null> => ((await isLoggedIn()) ? getMe() : null),
} as const;
const preferencesKey = ['preferences'] as const;

export const useStart = () => useQuery(startQuery);
export const useMe = () => useQuery(meQuery);
export const usePreferences = () => useQuery({ queryKey: preferencesKey, queryFn: getPreferences });
export const useCampusPlaces = () =>
  useQuery({ queryKey: ['campus-places'], queryFn: getCampusPlaces });

export function useSavePreferences() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (changes: Partial<Answers>) => savePreferences(changes),
    networkMode: 'always',
    onSuccess: (preferences) => client.setQueryData(preferencesKey, preferences),
  });
}
