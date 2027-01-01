import * as SecureStore from 'expo-secure-store';

/**
 * Keeps the sign-in session in the phone's protected storage (Keychain or Keystore).
 * Some iPhones refuse values above about 2048 bytes, so a long session is saved in pieces:
 * `<key>` holds the number of pieces, then `<key>.0`, `<key>.1` and so on.
 * The text is encoded first, so one letter is one byte and an emoji is never cut in half.
 */
const PIECE_LENGTH = 2000;
const options: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

// When a student does not want to stay logged in, the session lives only here and ends with the app.
const memory = new Map<string, string>();
let staysLoggedIn = true;

const pieceKey = (key: string, index: number) => `${key}.${index}`;

async function countPieces(key: string): Promise<number> {
  return Number((await SecureStore.getItemAsync(key)) ?? 0);
}

async function removeItem(key: string): Promise<void> {
  memory.delete(key);
  const count = await countPieces(key);
  await SecureStore.deleteItemAsync(key);
  for (let index = 0; index < count; index += 1) {
    await SecureStore.deleteItemAsync(pieceKey(key, index));
  }
}

async function getItem(key: string): Promise<string | null> {
  const inMemory = memory.get(key);
  if (inMemory !== undefined) return inMemory;
  const count = await countPieces(key);
  if (count === 0) return null;

  const pieces: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const piece = await SecureStore.getItemAsync(pieceKey(key, index));
    if (piece === null) return null;
    pieces.push(piece);
  }
  return decodeURIComponent(pieces.join(''));
}

async function setItem(key: string, value: string): Promise<void> {
  await removeItem(key);
  if (!staysLoggedIn) {
    memory.set(key, value);
    return;
  }
  const encoded = encodeURIComponent(value);
  const count = Math.ceil(encoded.length / PIECE_LENGTH);
  for (let index = 0; index < count; index += 1) {
    const piece = encoded.slice(index * PIECE_LENGTH, (index + 1) * PIECE_LENGTH);
    await SecureStore.setItemAsync(pieceKey(key, index), piece, options);
  }
  // The count is saved last. If the phone stops half way, the session counts as signed out.
  await SecureStore.setItemAsync(key, String(count), options);
}

/** Ask this before the code is checked, because the session is saved right after. */
function stayLoggedIn(stay: boolean): void {
  staysLoggedIn = stay;
}

export const secureSessionStorage = { getItem, setItem, removeItem, stayLoggedIn };
