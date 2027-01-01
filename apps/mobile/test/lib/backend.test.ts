import { BackendError, getMe } from '@/lib/backend';
import { supabase } from '@/lib/supabase';

jest.mock('@/lib/supabase', () => ({ supabase: { rpc: jest.fn() } }));
const answer = (reply: object) => jest.mocked(supabase.rpc).mockResolvedValue(reply as never);

test('the answer of the backend comes back as it is', async () => {
  answer({ data: { state: 'new' }, error: null });

  await expect(getMe()).resolves.toEqual({ state: 'new' });
  expect(supabase.rpc).toHaveBeenCalledWith('me_v1', undefined);
});

test.each([
  [{ status: 400, error: { message: 'username_taken' } }, 'username_taken'],
  [{ status: 401, error: { message: 'permission denied for function me_v1' } }, 'signed_out'],
  [{ status: 0, error: { message: 'TypeError: Network request failed' } }, 'offline'],
  [{ status: 500, error: { message: 'relation "x" does not exist' } }, 'unknown'],
])('%j becomes %s, and technical words stay inside', async (reply, code) => {
  answer({ data: null, ...reply });

  await expect(getMe()).rejects.toEqual(new BackendError(code));
});
