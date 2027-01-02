import { createClient } from '@supabase/supabase-js';

export function required(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`${name} is not set. See supabase/functions/.env.example.`);
  return value;
}

const secretKeys = JSON.parse(required('SUPABASE_SECRET_KEYS')) as { default: string };
const connect = () =>
  createClient(required('SUPABASE_URL'), secretKeys.default, {
    db: { schema: 'api' },
    auth: { persistSession: false, autoRefreshToken: false },
  });
/** Our server's own way into the database. It can do everything, so it never leaves this folder. */
export const database = connect();
/** Checking a code logs somebody in. So it gets its own connection, and `database` stays our server. */
export const signInClient = connect;

/** Who sent the request, checked by the sign-in service. Null for a guest. */
export async function userOf(request: Request): Promise<{ id: string; email?: string } | null> {
  const token = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1];
  if (!token) return null;
  const { data, error } = await database.auth.getUser(token);
  return error ? null : data.user;
}
export const studentOf = async (request: Request) => (await userOf(request))?.id ?? null;

/** Calls one of our functions. Its short word comes back as the message of the error. */
export async function ask<Answer>(name: string, values?: Record<string, unknown>): Promise<Answer> {
  const { data, error } = await database.rpc(name, values);
  if (error) throw new Error(error.code === 'P0001' ? error.message : `${name}: ${error.code}`);
  return data as Answer;
}
