import { randomUUID } from 'expo-crypto';

/** One key for one form. Sending the form twice, after a lost connection, still counts once. */
export const newKey = () => randomUUID();
