import * as SecureStore from 'expo-secure-store';

import { secureSessionStorage } from '@/lib/secure-session-storage';

const mockSaved = new Map<string, string>();

jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
  getItemAsync: jest.fn(async (key: string) => mockSaved.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => void mockSaved.set(key, value)),
  deleteItemAsync: jest.fn(async (key: string) => void mockSaved.delete(key)),
}));

beforeEach(() => mockSaved.clear());

const long = 'a'.repeat(5000);

test('a long session comes back exactly as it was saved', async () => {
  await secureSessionStorage.setItem('session', long);

  expect(await secureSessionStorage.getItem('session')).toBe(long);
});

test('every saved piece stays under the size that some iPhones refuse', async () => {
  await secureSessionStorage.setItem('session', 'é👗'.repeat(1500));

  for (const value of mockSaved.values()) {
    expect(new TextEncoder().encode(value).length).toBeLessThanOrEqual(2048);
  }
});

test('names with accents and emoji survive being cut into pieces', async () => {
  const name = 'é👗'.repeat(1500);
  await secureSessionStorage.setItem('session', name);

  // Real protected storage saves UTF-8, where half of an emoji is lost.
  for (const [key, value] of mockSaved) {
    mockSaved.set(key, new TextDecoder().decode(new TextEncoder().encode(value)));
  }

  expect(await secureSessionStorage.getItem('session')).toBe(name);
});

test('a shorter session replaces a longer one with nothing left over', async () => {
  await secureSessionStorage.setItem('session', long);
  await secureSessionStorage.setItem('session', 'short');

  expect(await secureSessionStorage.getItem('session')).toBe('short');
  expect(mockSaved.size).toBe(2);
});

test('signing out removes every piece', async () => {
  await secureSessionStorage.setItem('session', long);
  await secureSessionStorage.removeItem('session');

  expect(mockSaved.size).toBe(0);
  expect(await secureSessionStorage.getItem('session')).toBeNull();
});

test('a session with a missing piece counts as signed out', async () => {
  await secureSessionStorage.setItem('session', long);
  mockSaved.delete('session.1');

  expect(await secureSessionStorage.getItem('session')).toBeNull();
});

test('the session never leaves this phone through a backup', async () => {
  await secureSessionStorage.setItem('session', 'short');

  expect(SecureStore.setItemAsync).toHaveBeenLastCalledWith(
    expect.any(String),
    expect.any(String),
    { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY },
  );
});

test('a student who does not stay logged in leaves nothing on the phone', async () => {
  await secureSessionStorage.setItem('session', 'old');
  secureSessionStorage.stayLoggedIn(false);
  await secureSessionStorage.setItem('session', 'new');

  expect(await secureSessionStorage.getItem('session')).toBe('new');
  expect(mockSaved.size).toBe(0);

  secureSessionStorage.stayLoggedIn(true);
  await secureSessionStorage.setItem('session', 'newer');
  expect(await secureSessionStorage.getItem('session')).toBe('newer');
  expect(mockSaved.size).toBeGreaterThan(0);
});
