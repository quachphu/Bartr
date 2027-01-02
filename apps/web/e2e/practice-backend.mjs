// The practice backend for the website tests: the real database functions, without email.
// A second address lets a test read a code, like a student reads an email.
import { createServer } from 'node:http';

import { startBackend } from '../../../tools/dev/backend.mjs';
import { backendPort, helperPort } from './ports.mjs';

const codes = new Map();
const backend = await startBackend({
  port: backendPort,
  everything: true,
  onCode: (email, code) => void codes.set(email, code),
});

// Everybody who shares an item here may earn.
backend.stripe.says('ready');

createServer(async (request, response) => {
  const { pathname, searchParams } = new URL(request.url ?? '/', 'http://localhost');
  const answer =
    pathname === '/code'
      ? (codes.get(searchParams.get('email')) ?? null)
      : pathname === '/rows'
        ? await backend.rows(String(searchParams.get('sql')))
        : 'ready';
  response.writeHead(200, { 'content-type': 'application/json' });
  response.end(JSON.stringify(answer));
}).listen(helperPort, '127.0.0.1');
