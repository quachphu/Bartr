import {
  focusManager,
  QueryClient,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { useEffect } from 'react';
import { AppState } from 'react-native';

import {
  allowAi,
  askForDraft,
  BackendError,
  changeAccount,
  getAccount,
  getBorrowChoices,
  getCampusPlaces,
  getLendChoices,
  getCase,
  getCasePhotos,
  getCases,
  getBlockedStudents,
  getChat,
  getChats,
  getEarningsSetup,
  getExchange,
  getExchangePhotos,
  getFeed,
  getItem,
  getItemChoices,
  getMe,
  getItemOffers,
  getMyExchanges,
  getMyItems,
  getNotices,
  getOffer,
  getPlanChoices,
  getPreferences,
  getSavedItems,
  getSearches,
  getSelling,
  getStart,
  getStudent,
  readNotices,
  saveItem,
  savePreferences,
  sendMessage,
  showCode,
  type Answers,
  type Exchange,
  type Filters,
  type Me,
  type PhotoPart,
  getMoney,
  getMoneyAndBank,
  requestWithdrawal,
} from './backend';
import { readPhotoText } from './draft-files';
import { addPhoto } from './draft-store';
import type { ItemDraft } from './item-draft';
import { publishDraft } from './publish-draft';
import { isLoggedIn } from './sign-in';

// Nothing is asked while the app is in the background, and everything old is asked again after that.
AppState.addEventListener('change', (state) => focusManager.setFocused(state === 'active'));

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
/** The words about buying and selling exist only while the switch is on. */
export const useCanBuy = () => useStart().data?.switches.paid_deals === true;
/** The same for borrowing and lending. A loan that began is still shown without it. */
export const useCanBorrow = () => useStart().data?.switches.borrowing === true;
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
export const useFeed = (filters: Filters, on = true) =>
  useInfiniteQuery({
    queryKey: ['items', 'feed', filters],
    queryFn: ({ pageParam }) => getFeed(filters, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next,
    // The old items stay on the screen until the new ones are here.
    placeholderData: (before) => before,
    enabled: on,
  });
export const useSavedItems = () =>
  useQuery({ queryKey: ['items', 'saved'], queryFn: getSavedItems });
export const searchesKey = ['searches'] as const;
export const useSearches = () => useQuery({ queryKey: searchesKey, queryFn: getSearches });
export const useStudent = (username: string) =>
  useQuery({ queryKey: ['items', 'student', username], queryFn: () => getStudent(username) });
export const useBlockedStudents = () =>
  useQuery({ queryKey: ['items', 'blocked'], queryFn: getBlockedStudents });

const exchangesKey = ['exchanges'] as const;
const exchangeKey = (id: string) => [...exchangesKey, 'one', id];
export const useMyExchanges = (on = true) =>
  useQuery({
    queryKey: [...exchangesKey, 'list'],
    queryFn: getMyExchanges,
    enabled: on,
    refetchInterval: 60_000,
  });
export const useOffer = (id: string) =>
  useQuery({ queryKey: [...exchangesKey, 'offer', id], queryFn: () => getOffer(id) });
export const useItemOffers = (item: string) =>
  useQuery({ queryKey: [...exchangesKey, 'item', item], queryFn: () => getItemOffers(item) });
/** `live` is for two students who stand next to each other: one sees what the other one pressed. */
export const useExchange = (id: string, live = false) =>
  useQuery({
    queryKey: exchangeKey(id),
    queryFn: () => getExchange(id),
    refetchInterval: live ? 3_000 : 30_000,
  });
export const usePlanChoices = (id: string) =>
  useQuery({ queryKey: [...exchangesKey, 'choices', id], queryFn: () => getPlanChoices(id) });
export const useExchangePhotos = (id: string) =>
  useQuery({
    queryKey: [...exchangesKey, 'photos', id],
    queryFn: () => getExchangePhotos(id),
    refetchInterval: 3_000,
  });
/** A new code before the old one ends. It is never kept after the screen is closed. */
export const useCode = (id: string) =>
  useQuery({
    queryKey: [...exchangesKey, 'code', id],
    queryFn: () => showCode(id),
    refetchInterval: 55_000,
    refetchOnMount: 'always',
    staleTime: 0,
    gcTime: 0,
  });

/** One step in an exchange. Its answer is the exchange as it is now. */
export function useExchangeStep<Input = void>(step: (input: Input) => Promise<Exchange>) {
  const client = useQueryClient();
  return useMutation({
    networkMode: 'always',
    mutationFn: step,
    onSuccess: (exchange) => {
      client.setQueryData(exchangeKey(exchange.id), exchange);
      refreshExchanges(client);
    },
  });
}
/** An offer, an answer or anything else that changes more than one list. */
export function useExchangeAction<Input, Answer>(action: (input: Input) => Promise<Answer>) {
  const client = useQueryClient();
  return useMutation({
    networkMode: 'always',
    mutationFn: action,
    onSuccess: () => refreshExchanges(client),
    // Somebody was faster, so the lists on this phone are old.
    onError: () => refreshExchanges(client),
  });
}
function refreshExchanges(client: QueryClient): void {
  void client.invalidateQueries({ queryKey: ['items'] });
  void client.invalidateQueries({ queryKey: exchangesKey });
}

const chatsKey = ['chats'] as const;
export const useChats = (on = true) =>
  useQuery({
    queryKey: [...chatsKey, 'list'],
    queryFn: getChats,
    enabled: on,
    refetchInterval: 30_000,
  });
/** Opening a chat marks it as read, so the list is asked again after that. */
export function useChat(id: string) {
  const client = useQueryClient();
  return useQuery({
    queryKey: [...chatsKey, 'one', id],
    queryFn: async () => {
      const chat = await getChat(id);
      void client.invalidateQueries({ queryKey: [...chatsKey, 'list'] });
      return chat;
    },
    refetchInterval: 4_000,
    refetchOnMount: 'always',
  });
}
export function useSendMessage(id: string) {
  const client = useQueryClient();
  return useMutation({
    networkMode: 'always',
    mutationFn: ({ key, body }: { key: string; body: string }) => sendMessage(key, id, body),
    onSuccess: () => client.invalidateQueries({ queryKey: chatsKey }),
  });
}

const accountKey = ['account'] as const;
export const useAccount = () => useQuery({ queryKey: accountKey, queryFn: getAccount });
export function useChangeAccount() {
  const client = useQueryClient();
  return useMutation({
    networkMode: 'always',
    mutationFn: changeAccount,
    onSuccess: (account) => {
      client.setQueryData(accountKey, account);
      void client.invalidateQueries({ queryKey: meQuery.queryKey });
    },
  });
}

/** Every look asks Stripe, so a message that was lost never keeps a student waiting. */
export const useEarnings = (isOpen = true) =>
  useQuery({
    queryKey: ['earnings'],
    queryFn: getEarningsSetup,
    enabled: isOpen,
    refetchInterval: ({ state }) => (state.data?.state === 'checking' ? 30_000 : false),
  });

const moneyKey = ['money'] as const;
/** It changes without this phone, so every look asks again. */
export const useMoney = () =>
  useQuery({ queryKey: [...moneyKey, 'all'], queryFn: getMoney, staleTime: 0 });
export const useMoneyAndBank = (isOpen = true) =>
  useQuery({
    queryKey: [...moneyKey, 'bank'],
    queryFn: getMoneyAndBank,
    staleTime: 0,
    enabled: isOpen,
  });
/** After a refusal too: the page then shows the new cost or the new reason. */
export function useWithdraw(key: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ cents, cost }: { cents: number; cost: number }) =>
      requestWithdrawal(key, cents, cost),
    onSettled: () => client.invalidateQueries({ queryKey: moneyKey }),
  });
}

/** The limits of a price grow after the first exchanges. */
export const useSelling = () => useQuery({ queryKey: ['selling'], queryFn: getSelling });

/** Which days the calendars show, and the limits of a loan. */
export const useLendChoices = () =>
  useQuery({ queryKey: ['items', 'lend-choices'], queryFn: getLendChoices });
export const useBorrowChoices = () =>
  useQuery({
    queryKey: [...exchangesKey, 'borrow-choices'],
    queryFn: getBorrowChoices,
    staleTime: 0,
  });

/** Saved answers, items and searches change, so all of them are asked again. */
export function useForget(forget: () => Promise<void>) {
  const client = useQueryClient();
  return useMutation({
    networkMode: 'always',
    mutationFn: forget,
    onSuccess: () => client.invalidateQueries(),
  });
}

const casesKey = ['cases'] as const;
export const useCases = (on = true) =>
  useQuery({ queryKey: [...casesKey, 'list'], queryFn: getCases, enabled: on });
export const useCase = (id: string) =>
  useQuery({
    queryKey: [...casesKey, 'one', id],
    queryFn: () => getCase(id),
    refetchInterval: 30_000,
  });
export const useCasePhotos = (id: string) =>
  useQuery({ queryKey: [...casesKey, 'photos', id], queryFn: () => getCasePhotos(id) });
/** A report can hide an item, so the lists of items are old after it. */
export function useCaseAction<Input, Answer>(action: (input: Input) => Promise<Answer>) {
  const client = useQueryClient();
  return useMutation({
    networkMode: 'always',
    mutationFn: action,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: casesKey });
      // An answer about a loan can complete it.
      refreshExchanges(client);
    },
  });
}

const noticesKey = ['notices'] as const;
/** Alerts inside the app. It asks again each minute while the app is open. */
export const useNotices = (on = true) =>
  useQuery({
    queryKey: noticesKey,
    queryFn: getNotices,
    enabled: on,
    refetchInterval: 60_000,
  });
/** The new ones stay marked until the student leaves the screen. Then the dot on Home goes away. */
export function useReadNoticesWhenLeaving() {
  const client = useQueryClient();
  useEffect(
    () => () => {
      // Without a connection they stay new, and that is right.
      readNotices().then(
        () => client.invalidateQueries({ queryKey: noticesKey }),
        () => undefined,
      );
    },
    [client],
  );
}

/** Puts a new answer in every list that shows this item. */
function withSaved(data: unknown, id: string, saved: boolean): unknown {
  if (Array.isArray(data)) return data.map((part) => withSaved(part, id, saved));
  if (typeof data !== 'object' || data === null) return data;
  if ('id' in data && data.id === id && 'saved' in data) return { ...data, saved };
  return Object.fromEntries(
    Object.entries(data).map(([name, part]) => [name, withSaved(part, id, saved)]),
  );
}

/** The heart changes at once. Without a connection it goes back. */
export function useSaveItem(id: string) {
  const client = useQueryClient();
  const show = (saved: boolean) =>
    client.setQueriesData({ queryKey: ['items'] }, (data: unknown) => withSaved(data, id, saved));
  return useMutation({
    networkMode: 'always',
    mutationFn: (saved: boolean) => saveItem(id, saved),
    onMutate: show,
    onError: (_problem, saved) => show(!saved),
    // The list of saved items is not refreshed at once, so a wrong tap there can be taken back.
    onSuccess: () =>
      void client.invalidateQueries({ queryKey: ['items', 'saved'], refetchType: 'none' }),
  });
}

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
