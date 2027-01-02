import * as backend from '@/lib/backend';
import { addPhoto, changeDraft, currentDraft, deleteAllDrafts } from '@/lib/draft-store';
import { publishDraft } from '@/lib/publish-draft';

const mockFiles = new Map<string, string>();
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('expo-crypto', () => {
  let count = 0;
  return { randomUUID: () => `uuid-${String((count += 1))}` };
});
jest.mock('@/lib/draft-files', () => ({
  readDrafts: () => mockFiles.get('drafts') ?? null,
  writeDrafts: (text: string) => void mockFiles.set('drafts', text),
  keepPhoto: async (uri: string) => {
    mockFiles.set(uri, 'photo');
    return uri;
  },
  uriOfFile: (name: string) => name,
  readPhoto: async (name: string) => name,
  deletePhoto: (name: string) => void mockFiles.delete(name),
}));
jest.mock('@/lib/backend', () => ({
  ...jest.requireActual('@/lib/backend'),
  sendPhoto: jest.fn(),
  publishItem: jest.fn(),
  changeItem: jest.fn(),
  saveDays: jest.fn(),
  askStripe: jest.fn(),
}));
const sendPhoto = jest.mocked(backend.sendPhoto);
const publishItem = jest.mocked(backend.publishItem);
const askStripe = jest.mocked(backend.askStripe);
const saveDays = jest.mocked(backend.saveDays);
const saved = () => JSON.parse(mockFiles.get('drafts') ?? '[]') as { title: string }[];

beforeEach(async () => {
  jest.resetAllMocks();
  deleteAllDrafts();
  mockFiles.clear();
  changeDraft({ title: 'Blazer', way: 'swap', promise: true });
  await addPhoto('front', 'front.jpg');
  await addPhoto('back', 'back.jpg');
});

test('every change is saved on the phone, and a new front photo replaces the old one', async () => {
  expect(saved()).toMatchObject([{ title: 'Blazer' }]);
  await addPhoto('front', 'better.jpg');
  expect(currentDraft().photos.map(({ file }) => file)).toEqual(['better.jpg', 'back.jpg']);
  expect(mockFiles.has('front.jpg')).toBe(false);
});

test('after publishing, the draft and its photos are gone from the phone', async () => {
  sendPhoto.mockResolvedValueOnce({ id: 'p1' }).mockResolvedValueOnce({ id: 'p2' });
  publishItem.mockResolvedValue({ id: 'item-1' });
  const { key } = currentDraft();

  await expect(publishDraft()).resolves.toBe('item-1');
  expect(publishItem).toHaveBeenCalledWith(
    key,
    expect.objectContaining({
      photos: [
        { id: 'p1', part: 'front' },
        { id: 'p2', part: 'back' },
      ],
    }),
  );
  expect(saved()).toEqual([]);
  expect([...mockFiles.keys()]).toEqual(['drafts']);
});

test('after a lost connection, only the missing photo is sent again, with the same key', async () => {
  sendPhoto
    .mockResolvedValueOnce({ id: 'p1' })
    .mockRejectedValueOnce(new backend.BackendError('offline'));
  const { key } = currentDraft();
  await expect(publishDraft()).rejects.toMatchObject({ code: 'offline' });
  expect(publishItem).not.toHaveBeenCalled();
  expect(saved()).toHaveLength(1);

  sendPhoto.mockResolvedValueOnce({ id: 'p2' });
  publishItem.mockResolvedValue({ id: 'item-1' });
  await publishDraft();
  expect(sendPhoto).toHaveBeenCalledTimes(3);
  expect(publishItem).toHaveBeenCalledWith(key, expect.anything());
});

test('photos that the server deleted after a day are sent once more', async () => {
  sendPhoto.mockImplementation(async () => ({ id: `p${String(sendPhoto.mock.calls.length)}` }));
  publishItem
    .mockRejectedValueOnce(new backend.BackendError('photo_unknown'))
    .mockResolvedValueOnce({ id: 'item-1' });
  await publishDraft();
  expect(sendPhoto).toHaveBeenCalledTimes(4);
  expect(publishItem.mock.calls[1]?.[1].photos.map(({ id }) => id)).toEqual(['p3', 'p4']);
});

test('a seller is asked at Stripe first, because an old answer is not enough', async () => {
  changeDraft({ way: 'sell', price: '25' });
  sendPhoto.mockResolvedValueOnce({ id: 'p1' }).mockResolvedValueOnce({ id: 'p2' });
  const steps: string[] = [];
  askStripe.mockImplementation(async () => void steps.push('stripe'));
  publishItem.mockImplementation(async () => (steps.push('publish'), { id: 'item-1' }));
  await publishDraft();
  expect(steps).toEqual(['stripe', 'publish']);
  expect(publishItem.mock.lastCall?.[1].sell).toEqual({ cents: 2500 });
});

test('an item to lend asks Stripe first, and the blocked days follow the listing', async () => {
  sendPhoto.mockResolvedValueOnce({ id: 'p1' }).mockResolvedValueOnce({ id: 'p2' });
  publishItem.mockResolvedValue({ id: 'item-1' });
  saveDays.mockRejectedValueOnce(new backend.BackendError('offline'));
  changeDraft({ way: 'borrow', value: '30', rental: '4', hours: 48, blockedDays: ['2027-04-20'] });

  // Nothing is lost when the second step fails: the draft is still here, and the key is the same.
  await expect(publishDraft()).rejects.toMatchObject({ code: 'offline' });
  expect(saved()).toHaveLength(1);
  await expect(publishDraft()).resolves.toBe('item-1');
  expect(askStripe).toHaveBeenCalled();
  expect(publishItem.mock.calls[0]?.[0]).toBe(publishItem.mock.calls[1]?.[0]);
  expect(saveDays).toHaveBeenLastCalledWith('item-1', ['2027-04-20'], 48);
  expect(saved()).toEqual([]);
});
