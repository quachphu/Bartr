import { isAuthApiError, isAuthRetryableFetchError } from '@supabase/supabase-js';

import { BackendError } from './backend';
import { secureSessionStorage } from './secure-session-storage';
import { supabase } from './supabase';

/** How long a code works. The same value as `otp_expiry` in supabase/config.jsonc. */
export const codeLifeMs = 10 * 60 * 1000;

function asBackendError(problem: Error): BackendError {
  if (isAuthRetryableFetchError(problem)) return new BackendError('offline');
  if (!isAuthApiError(problem)) return new BackendError('unknown');
  // Our hook in the database answers with its own short word.
  if (/^(not_a_school_email|campus_not_open)$/.test(problem.message)) {
    return new BackendError(problem.message);
  }
  if (problem.status === 429) return new BackendError('too_many_codes');
  return new BackendError(problem.code === 'otp_expired' ? 'wrong_code' : 'unknown');
}

/** The answer never says if an account exists. Only the right code opens that. */
export async function sendCode(email: string): Promise<void> {
  const { error } = await supabase.auth.signInWithOtp({ email: email.trim().toLowerCase() });
  if (error) throw asBackendError(error);
}

export async function checkCode(email: string, code: string, stay: boolean): Promise<void> {
  secureSessionStorage.stayLoggedIn(stay);
  const { error } = await supabase.auth.verifyOtp({
    email: email.trim().toLowerCase(),
    token: code,
    type: 'email',
  });
  if (error) throw asBackendError(error);
}

/** Ends the session on this phone, also without internet. */
export async function logOut(): Promise<void> {
  await supabase.auth.signOut({ scope: 'local' });
}

/** Ends the session on every phone. It needs internet, because the other phones are not here. */
export async function logOutEverywhere(): Promise<void> {
  const { error } = await supabase.auth.signOut({ scope: 'global' });
  if (error) throw asBackendError(error);
}

export async function isLoggedIn(): Promise<boolean> {
  const { data } = await supabase.auth.getSession();
  return data.session !== null;
}
