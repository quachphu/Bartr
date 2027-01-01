import {
  QueryClient,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import {
  allowAi,
  askForDraft,
  BackendError,
  getCampusPlaces,
  getFeed,
  getItem,
  getItemChoices,
  getMe,
  getMyItems,
  getPreferences,
  getStart,
  savePreferences,
  type Answers,
  type Me,
  type PhotoPart,
  type Way,
} from './backend';
import { readPhotoText } from './draft-files';
import { addPhoto } from './draft-store';
import type { ItemDraft } from './item-draft';
import { publishDraft } from './publish-draft';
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

export function useAllowAi() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: allowAi,
    onSuccess: (me) => client.setQueryData(meQuery.queryKey, me),
  });
}

/** The lists of the form change almost never. */
export const useItemChoices = () =>
  useQuery({ queryKey: ['item-choices'], queryFn: getItemChoices, staleTime: Infinity });
export const useItem = (id: string) =>
  useQuery({ queryKey: ['items', id], queryFn: () => getItem(id) });
export const useMyItems = () => useQuery({ queryKey: ['items', 'mine'], queryFn: getMyItems });
export const useFeed = (way: Way | null) =>
  useInfiniteQuery({
    queryKey: ['items', 'feed', way],
    queryFn: ({ pageParam }) => getFeed(way, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next,
  });

/** Everything that shows items asks again: Home, the lists, the page of the item and my items. */
export function useChangeItems<Values, Answer>(change: (values: Values) => Promise<Answer>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: change,
    onSuccess: () => void client.invalidateQueries({ queryKey: ['items'] }),
  });
}
export const usePublish = () => useChangeItems<void, string>(publishDraft);

/** One question for one set of photos. Opening the screen again shows the same answer. */
export const useAiDraft = ({ aiKey, photos }: ItemDraft) =>
  useQuery({
    queryKey: ['ai-draft', aiKey],
    queryFn: async () => {
      const files = photos.flatMap(({ part, file }) =>
        file && ['front', 'back', 'label'].includes(part) ? [[part, file] as const] : [],
      );
      const texts = await Promise.all(
        files.map(async ([part, file]) => [part, await readPhotoText(file)] as const),
      );
      return askForDraft(aiKey, Object.fromEntries(texts));
    },
    staleTime: Infinity,
    retry: false,
  });

/** Photos are kept one after another, so their order on the screen is the order of the student. */
export const useAddPhotos = () =>
  useMutation({
    networkMode: 'always',
    mutationFn: async (photos: readonly { part: PhotoPart; uri: string }[]) => {
      for (const { part, uri } of photos) await addPhoto(part, uri);
    },
  });
