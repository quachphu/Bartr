import { createContext, use, useState, type ReactNode } from 'react';

/** The answers before the account exists. They live in memory only and end with the app. */
export type AccountDraft = {
  readonly over18: boolean;
  readonly email: string;
  /** When the last code was sent, in milliseconds. */
  readonly sentAt: number;
  readonly firstName: string;
  readonly lastName: string;
  readonly preferredName: string;
  readonly username: string;
};
type Change = (changes: Partial<AccountDraft>) => void;

const empty: AccountDraft = {
  over18: false,
  email: '',
  sentAt: 0,
  firstName: '',
  lastName: '',
  preferredName: '',
  username: '',
};
const Draft = createContext<readonly [AccountDraft, Change]>([empty, () => undefined]);

type ProviderProps = { children: ReactNode; start?: Partial<AccountDraft> };

export function AccountDraftProvider({ children, start }: ProviderProps) {
  const [draft, setDraft] = useState<AccountDraft>({ ...empty, ...start });
  const change: Change = (changes) => setDraft((old) => ({ ...old, ...changes }));
  return <Draft value={[draft, change]}>{children}</Draft>;
}

export const useAccountDraft = () => use(Draft);
