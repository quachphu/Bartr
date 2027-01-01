// A practice backend for one computer. It answers like Supabase for the few calls the app makes, and it
// runs the real functions from supabase/migrations. It sends no email and forgets everything at the end.
// Never put this on the internet: it exists so the app can be tried without Docker.
import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { text } from 'node:stream/consumers';

import { openDatabase } from '../../supabase/tests/local-database.mjs';

const seed = new URL('../../supabase/seed.sql', import.meta.url);
const hour = 3600;
const codeLife = 10 * 60 * 1000;
const headers = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'content-type': 'application/json',
};

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

/** @param {{ port?: number, everything?: boolean, onCode?: (email: string, code: string) => void }} options */
export async function startBackend({ port = 54321, everything = false, onCode = () => {} } = {}) {
  const db = await openDatabase();
  await db.exec(readFileSync(seed, 'utf8'));
  if (everything) await db.exec('update app.feature_flags set is_on = true');

  const secret = randomUUID();
  const codes = new Map();
  const refreshTokens = new Map();

  const sign = (body) => createHmac('sha256', secret).update(body).digest('base64url');
  const userOf = (request) => {
    const [head, body, signature = ''] = (request.headers.authorization ?? '')
      .replace('Bearer ', '')
      .split('.');
    const expected = Buffer.from(sign(`${head}.${body}`));
    const given = Buffer.from(signature);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return undefined;
    const claims = JSON.parse(Buffer.from(body, 'base64url').toString());
    return claims.exp > Date.now() / 1000 ? claims : undefined;
  };
  const session = ({ id, email }) => {
    const now = Math.floor(Date.now() / 1000);
    const claims = { sub: id, email, role: 'authenticated', iat: now, exp: now + hour };
    const body = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(claims)}`;
    const refresh = randomUUID();
    refreshTokens.set(refresh, { id, email });
    return {
      access_token: `${body}.${sign(body)}`,
      token_type: 'bearer',
      expires_in: hour,
      expires_at: now + hour,
      refresh_token: refresh,
      user: {
        id,
        email,
        aud: 'authenticated',
        role: 'authenticated',
        app_metadata: {},
        user_metadata: {},
      },
    };
  };
  const refused = (status, code, msg = code) => ({ status, body: { code, error_code: code, msg } });

  /** Runs one function of the api schema as a guest or as the student, like Supabase does. */
  async function callFunction(name, values, user) {
    if (!/^[a-z_]+_v\d+$/.test(name)) return refused(404, 'PGRST202');
    const names = Object.keys(values);
    if (names.some((key) => !/^p_[a-z_]+$/.test(key))) return refused(400, 'PGRST102');
    const list = names.map((key, index) => `${key} => $${index + 1}`).join(', ');
    try {
      const body = await db.transaction(async (tx) => {
        await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user?.sub ?? '']);
        await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`);
        const { rows } = await tx.query(
          `select to_jsonb(api.${name}(${list})) as answer`,
          Object.values(values),
        );
        return rows[0].answer;
      });
      return { status: 200, body };
    } catch (error) {
      const status = error.code === '42501' ? (user ? 403 : 401) : 400;
      return {
        status,
        body: { code: error.code, message: error.message, details: null, hint: null },
      };
    }
  }

  const routes = {
    'POST /auth/v1/otp': async ({ email = '' }) => {
      const address = email.trim().toLowerCase();
      const { rows: known } = await db.query('select id from auth.users where email = $1', [
        address,
      ]);
      if (known.length === 0) {
        const { rows } = await db.query('select app.before_user_created($1) as answer', [
          { user: { email: address } },
        ]);
        const problem = rows[0].answer.error;
        if (problem) return refused(problem.http_code, 'hook_error', problem.message);
      }
      const code = String(randomInt(1_000_000)).padStart(6, '0');
      codes.set(address, { code, until: Date.now() + codeLife });
      onCode(address, code);
      return { status: 200, body: {} };
    },
    'POST /auth/v1/verify': async ({ email = '', token }) => {
      const address = email.trim().toLowerCase();
      const waiting = codes.get(address);
      if (!waiting || waiting.code !== token || waiting.until < Date.now()) {
        return refused(403, 'otp_expired', 'Token has expired or is invalid');
      }
      codes.delete(address);
      await db.query(
        `insert into auth.users (id, email, email_confirmed_at)
         select $1, $2, now() where not exists (select 1 from auth.users where email = $2)`,
        [randomUUID(), address],
      );
      const { rows } = await db.query('select id, email from auth.users where email = $1', [
        address,
      ]);
      return { status: 200, body: session(rows[0]) };
    },
    'POST /auth/v1/token': async ({ refresh_token: refresh }) => {
      const owner = refreshTokens.get(refresh);
      if (!owner) return refused(400, 'refresh_token_not_found');
      refreshTokens.delete(refresh);
      return { status: 200, body: session(owner) };
    },
    'POST /auth/v1/logout': async () => ({ status: 204 }),
  };

  async function answer(request) {
    const { pathname } = new URL(request.url, 'http://localhost');
    if (request.method === 'OPTIONS') return { status: 204 };
    const body = JSON.parse((await text(request)) || '{}');
    const name = /^\/rest\/v1\/rpc\/(\w+)$/.exec(pathname)?.[1];
    if (name) return callFunction(name, body, userOf(request));
    const route = routes[`${request.method} ${pathname}`];
    return route ? route(body) : refused(404, 'not_found');
  }

  const server = createServer((request, response) => {
    answer(request)
      .catch((error) => refused(500, 'practice_backend', String(error)))
      .then(({ status, body }) => {
        response.writeHead(status, headers);
        response.end(body === undefined ? undefined : JSON.stringify(body));
      });
  });
  // Only this computer can reach it.
  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve));

  return {
    url: `http://127.0.0.1:${server.address().port}`,
    close: async () => {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
      await db.close();
    },
  };
}
