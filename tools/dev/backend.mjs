// A practice backend for one computer. It answers like Supabase for the few calls the app makes, and it
// runs the real functions from supabase/migrations. It sends no email and forgets everything at the end.
// Never put this on the internet: it exists so the app can be tried without Docker.
import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { buffer } from 'node:stream/consumers';

import { handleApplication } from '../../supabase/functions/applications/handler.ts';
import {
  factsOf,
  makePayer,
  readPayment,
  startHold,
  stripeFor,
  takePayment,
  useCard,
} from '../../supabase/functions/_shared/stripe.ts';
import { handleConnectSession } from '../../supabase/functions/connect-session/handler.ts';
import { handleEarningsCheck } from '../../supabase/functions/earnings-check/handler.ts';
import { handleDeleteAccount } from '../../supabase/functions/delete-account/handler.ts';
import { handleExchangePhoto } from '../../supabase/functions/exchange-photos/handler.ts';
import { handleListingDraft } from '../../supabase/functions/listing-draft/handler.ts';
import { handleListingPhoto } from '../../supabase/functions/listing-photos/handler.ts';
import { handleHandoff } from '../../supabase/functions/handoff/handler.ts';
import { handlePaymentCheck } from '../../supabase/functions/payment-check/handler.ts';
import { handleStripePage } from '../../supabase/functions/stripe-page/handler.ts';
import { handlePayment } from '../../supabase/functions/payment/handler.ts';
import { handleWork } from '../../supabase/functions/worker/handler.ts';
import { tasks } from '../../supabase/functions/worker/tasks.ts';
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

/** What our practice AI always answers. It costs nothing and sends nothing away. */
const exampleAnswer = {
  shows: 'one_item',
  title: 'Navy wool blazer',
  type: 'Coat',
  color: 'Blue',
  description: 'Single-breasted wool blazer with two buttons. Fully lined.',
  size: 'L',
  brand: null,
  material: 'Wool',
};

/**
 * Answers like Stripe about seller accounts. At first, every question is open.
 */
function practiceStripe() {
  /** @type {Map<string, string>} */
  const accounts = new Map();
  const answers = {
    open: ['restricted', ['external_account']],
    checking: ['pending', []],
    ready: ['active', []],
    asks: ['active', ['external_account']],
    paused: ['restricted', ['external_account']],
    refused: ['rejected', []],
    nothing: null,
  };
  let bank = { id: 'ba_practice1', name: 'Example Bank', last4: '6789' };
  /** @type {[string, string[]] | null} */
  let answer = ['restricted', ['external_account']];
  const heard = () => {
    if (!answer) throw new Error('Stripe does not answer');
    return answer;
  };
  return {
    accountFor(/** @type {string} */ key) {
      heard();
      accounts.set(key, accounts.get(key) ?? `acct_practice${accounts.size + 1}`);
      return /** @type {string} */ (accounts.get(key));
    },
    openForm() {
      heard();
      return 'practice_secret';
    },
    read(/** @type {string} */ id) {
      const [status, questions] = heard();
      return /** @type {Parameters<typeof factsOf>[0]} */ (
        /** @type {unknown} */ ({
          bank,
          account: {
            id,
            closed: false,
            configuration: {
              recipient: {
                capabilities: {
                  stripe_balance: { stripe_transfers: { status }, payouts: { status } },
                },
              },
            },
            requirements: {
              entries: questions.map((description) => ({
                awaiting_action_from: 'user',
                description,
              })),
            },
          },
        })
      );
    },
    /** The student added another bank account on Stripe's own page. */
    changeBank(/** @type {string} */ last4) {
      bank = { ...bank, id: `ba_practice${last4}`, last4 };
    },
    says(/** @type {keyof typeof answers} */ what, /** @type {string[] | undefined} */ questions) {
      const [status, usual] = answers[what] ?? [];
      answer = status ? [String(status), questions ?? /** @type {string[]} */ (usual)] : null;
    },
    accounts: () => accounts.size,
  };
}

/**
 * Answers like Stripe about payments. The buyer confirms on the phone, in a sheet that a browser does not have.
 * So the card answers when the app asks our server how the payment is.
 */
function practicePayments() {
  // The errors of the same Stripe package that our server functions use. This made-up key calls nobody.
  const { errors } = /** @type {typeof import('stripe').default} */ (
    stripeFor('sk_test_practice', 'local').constructor
  );
  /** @type {Map<string, {id: string, status: string, amount: number, amount_received: number, capture_method: string, client_secret: string, payment_method: string | null, latest_charge: object | null}>} */
  const all = new Map();
  /** @type {'good' | 'refused' | 'away'} */
  let card = 'good';
  /** @type {'pays' | 'returns'} */
  let bank = 'pays';
  /** @type {Map<string, {id: string, status: string, arrival_date: number, failure_code: string | null}>} */
  const payouts = new Map();
  /** @type {Map<string, {id: string, status: string, metadata: object, failure_reason: string | null}>} */
  const refunds = new Map();
  /** @type {Map<string, {id: string, payment_intent: string, [fact: string]: unknown}>} */
  const disputes = new Map();
  const named = (kind, key) => `${kind}_${key.replace(/\W/g, '')}`;
  const inDays = (days) => Math.floor(Date.now() / 1000) + days * 24 * hour;
  const week = 7 * 24 * hour;
  const change = (id, from, changes) => {
    if (card === 'away') throw new Error('Stripe does not answer');
    const payment = all.get(id);
    if (!payment || (from && !from.test(payment.status))) throw new Error('Stripe refuses this');
    return Object.assign(payment, typeof changes === 'function' ? changes(payment) : changes);
  };
  const holding = { card: { capture_before: Math.floor(Date.now() / 1000) + week } };
  const paid = (id, amount) => ({
    status: 'succeeded',
    amount_received: amount,
    latest_charge: {
      id: `ch_${id}`,
      balance_transaction: { fee: Math.round(amount * 0.029) + 30, available_on: inDays(2) },
    },
  });
  /** A card said yes: a hold, or a charge when the amount is taken at once. */
  const use = (id, method) =>
    change(id, /^requires_payment_method$/, ({ amount, capture_method }) => ({
      payment_method: method,
      ...(capture_method === 'automatic'
        ? paid(id, amount)
        : {
            status: 'requires_capture',
            latest_charge: { payment_method_details: holding },
          }),
    }));
  const stripe = /** @type {import('stripe').default} */ (
    /** @type {unknown} */ ({
      paymentIntents: {
        create: async ({ amount, capture_method }, { idempotencyKey }) => {
          if (card === 'away') throw new Error('Stripe does not answer');
          const id = `pi_practice_${idempotencyKey.replace(/\W/g, '')}`;
          const begun = { status: 'requires_payment_method', amount, amount_received: 0 };
          const empty = { payment_method: null, latest_charge: null };
          if (!all.has(id)) {
            all.set(id, { id, ...begun, capture_method, client_secret: `${id}_secret`, ...empty });
          }
          return all.get(id);
        },
        retrieve: async (id) => change(id, null, {}),
        /** The saved card of a borrower, without the sheet. */
        confirm: async (id, { payment_method }) => {
          if (card === 'refused') {
            throw new errors.StripeCardError({ type: 'card_error', code: 'card_declined' });
          }
          return use(id, payment_method);
        },
        capture: async (id, { amount_to_capture }) =>
          change(id, /^requires_capture$/, ({ amount }) => paid(id, amount_to_capture ?? amount)),
        cancel: async (id) => change(id, /^requires_/, { status: 'canceled' }),
      },
      customers: {
        create: async (_details, { idempotencyKey }) => ({ id: named('cus', idempotencyKey) }),
        del: async () => ({}),
      },
      paymentMethods: { detach: async () => ({}) },
      balanceSettings: { update: async () => ({}) },
      transfers: {
        create: async (_details, { idempotencyKey }) => ({ id: named('tr', idempotencyKey) }),
        createReversal: async (_transfer, _details, { idempotencyKey }) => ({
          id: named('trr', idempotencyKey),
        }),
      },
      refunds: {
        create: async ({ metadata }, { idempotencyKey }) => {
          const id = named('re', idempotencyKey);
          const begun = { id, status: 'pending', metadata, failure_reason: null };
          refunds.set(id, refunds.get(id) ?? begun);
          return refunds.get(id);
        },
        retrieve: async (id) => {
          const [status, failure_reason] =
            bank === 'pays' ? ['succeeded', null] : ['failed', 'expired_or_canceled_card'];
          return Object.assign(refunds.get(id) ?? {}, { status, failure_reason });
        },
      },
      disputes: { retrieve: async (id) => disputes.get(id) },
      payouts: {
        create: async (_details, { idempotencyKey }) => {
          const id = named('po', idempotencyKey);
          const begun = { id, status: 'pending', arrival_date: inDays(2), failure_code: null };
          payouts.set(id, payouts.get(id) ?? begun);
          return payouts.get(id);
        },
        retrieve: async (id) => {
          const [status, failure_code] =
            bank === 'pays' ? ['paid', null] : ['failed', 'account_closed'];
          return Object.assign(payouts.get(id) ?? {}, { status, failure_code });
        },
      },
    })
  );
  return {
    stripe,
    closeSheet(/** @type {string} */ id) {
      if (card !== 'good' || all.get(id)?.status !== 'requires_payment_method') return;
      use(id, `pm_practice_${id.replace(/\W/g, '')}`);
    },
    card: (/** @type {typeof card} */ what) => void (card = what),
    bank: (/** @type {typeof bank} */ what) => void (bank = what),
    /** The bank of the newest buyer asks for the money back, and decides later. Returns the id. */
    dispute(/** @type {'needs_response' | 'under_review' | 'won' | 'lost'} */ status) {
      const paid = [...all.values()].filter((one) => one.status === 'succeeded').at(-1);
      if (!paid) throw new Error('Nobody paid yet');
      const id = named('dp', paid.id.replace('pi_practice_', ''));
      const taken = [{ amount: -paid.amount, fee: 1500 }];
      const back = [{ amount: paid.amount, fee: 0 }];
      disputes.set(id, {
        id,
        payment_intent: paid.id,
        status,
        reason: 'product_not_received',
        evidence_details: { due_by: inDays(9) },
        balance_transactions: status === 'won' ? [...taken, ...back] : taken,
      });
      return id;
    },
    endHolds() {
      for (const payment of all.values()) {
        if (payment.status === 'requires_capture') payment.status = 'canceled';
      }
    },
  };
}

/**
 * @param {{
 *   port?: number,
 *   everything?: boolean,
 *   onCode?: (email: string, code: string) => void,
 *   askAi?: () => Promise<object>,
 * }} options
 */
export async function startBackend({
  port = 54321,
  everything = false,
  onCode = () => {},
  askAi = async () => exampleAnswer,
} = {}) {
  const db = await openDatabase();
  await db.exec(readFileSync(seed, 'utf8'));
  await db.exec(
    `update app.feature_flags set is_on = true ${everything ? '' : "where name = 'ai_drafts'"}`,
  );

  // No paid deal begins before the company has its own money for refunds.
  if (everything) {
    await db.exec(`insert into app.reserve_rule (floor_cents) values (1000);
      select app.post_entry('company_money', 'practice', '[{"account": "stripe_balance", "cents": 100000}, {"account": "company_paid_in", "cents": -100000}]')`);
  }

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

  /** Calls one function of the api schema like our own server functions do. */
  async function ask(name, values = {}) {
    const names = Object.keys(values);
    const list = names.map((key, index) => `${key} => $${index + 1}`).join(', ');
    return db.transaction(async (tx) => {
      await tx.exec('set local role service_role');
      const { rows } = await tx.query(
        `select to_jsonb(api.${name}(${list})) as answer`,
        Object.values(values),
      );
      return rows[0].answer;
    });
  }

  const files = new Map();
  const privateFiles = new Map();
  let ownAddress = '';
  const studentOf = async (request) =>
    userOf({ headers: { authorization: request.headers.get('authorization') } })?.sub ?? null;
  const stripe = practiceStripe();
  const payments = practicePayments();
  const saveAccountFacts = (account, facts, seenAt) =>
    ask('update_payout_account_v1', {
      p_account: account,
      p_facts: facts,
      p_seen_at: seenAt.toISOString(),
    });
  const saveFacts = (intent, facts, seenAt) =>
    ask('update_payment_v1', {
      p_intent: intent,
      p_facts: facts,
      p_seen_at: seenAt.toISOString(),
    });
  // The real server functions. Only the storage, the AI and Stripe are replaced.
  const serverFunctions = {
    'listing-photos': (request) =>
      handleListingPhoto(request, {
        studentOf,
        newPhoto: (student) => ask('new_photo_v1', { p_student: student }),
        store: async (photo, bytes) => void files.set(photo, bytes),
        photoStored: (photo) => ask('photo_stored_v1', { p_photo: photo }),
        photosToDelete: () => ask('photos_to_delete_v1'),
        removeFiles: async (photos) => photos.forEach((photo) => files.delete(photo)),
        photosDeleted: (photos) => ask('photos_deleted_v1', { p_photos: photos }),
        afterAnswer: () => {},
      }),
    'listing-draft': (request) =>
      handleListingDraft(request, {
        studentOf,
        start: (student, key) => ask('start_ai_draft_v1', { p_student: student, p_key: key }),
        askAi: async () => ({ answer: await askAi(), inputTokens: 0, outputTokens: 0 }),
        finish: (student, key, outcome, draft, { inputTokens, outputTokens }) =>
          ask('finish_ai_draft_v1', {
            p_student: student,
            p_key: key,
            p_outcome: outcome,
            p_draft: draft,
            p_input_tokens: inputTokens,
            p_output_tokens: outputTokens,
          }),
      }),
    applications: (request) =>
      handleApplication(request, {
        newApplication: (key, application) =>
          ask('new_application_v1', { p_key: key, p_application: application }),
        store: async (id, type, bytes) => void privateFiles.set(`${id}.${type}`, bytes),
        resumeStored: (id) => ask('resume_stored_v1', { p_id: id }),
      }),
    'connect-session': (request) =>
      handleConnectSession(request, {
        studentOf,
        begin: (student) => ask('begin_earnings_v1', { p_student: student }),
        createAccount: async (_details, key) => stripe.accountFor(key),
        saveAccount: (student, account) =>
          ask('save_payout_account_v1', { p_student: student, p_account: account }),
        openForm: async () => stripe.openForm(),
      }),
    'earnings-check': (request) =>
      handleEarningsCheck(request, {
        studentOf,
        accountOf: (student) => ask('payout_account_v1', { p_student: student }),
        readAccount: async (account) => stripe.read(account),
        saveFacts: saveAccountFacts,
      }),
    'stripe-page': (request) =>
      handleStripePage(request, {
        studentOf,
        accountOf: (student) => ask('payout_account_v1', { p_student: student }),
        openPage: async () => 'https://connect.stripe.com/express/practice',
      }),
    payment: (request) =>
      handlePayment(request, {
        studentOf,
        begin: (student, exchange, total, agreed) =>
          ask('begin_payment_v1', {
            p_student: student,
            p_exchange: exchange,
            p_total_cents: total,
            p_agreed: agreed,
          }),
        payer: async (student, email) =>
          ask('save_payer_v1', {
            p_student: student,
            p_customer: await makePayer(payments.stripe, student, email),
          }),
        use: ({ id, card }, intent) =>
          useCard(payments.stripe, intent, card ?? '', { alone: false, once: id }),
        start: (payment) => startHold(payments.stripe, payment),
        saveIntent: (payment, intent) =>
          ask('save_payment_intent_v1', { p_payment: payment, p_intent: intent }),
        read: (intent) => readPayment(payments.stripe, intent),
        saveFacts,
      }),
    'payment-check': (request) =>
      handlePaymentCheck(request, {
        studentOf,
        intentOf: (student, exchange) =>
          ask('payment_intent_v1', { p_student: student, p_exchange: exchange }),
        read: (intent) => {
          payments.closeSheet(intent);
          return readPayment(payments.stripe, intent);
        },
        saveFacts,
      }),
    handoff: (request) =>
      handleHandoff(request, {
        studentOf,
        begin: (student, exchange, code) =>
          ask('begin_handoff_v1', { p_student: student, p_exchange: exchange, p_code: code }),
        take: (intent) => takePayment(payments.stripe, intent),
        saveFacts,
      }),
    'delete-account': (request) =>
      handleDeleteAccount(request, {
        whoIs: async () => {
          const user = userOf({ headers: { authorization: request.headers.get('authorization') } });
          return user ? { id: user.sub, email: user.email } : null;
        },
        ownerOfCode: async (email, code) => {
          const waiting = codes.get(email);
          if (waiting?.code !== code || waiting.until < Date.now()) return null;
          codes.delete(email);
          const { rows } = await db.query('select id from auth.users where email = $1', [email]);
          return rows[0]?.id ?? null;
        },
        leave: (student, why) => ask('leave_v1', { p_student: student, p_why: why }),
        deleteUser: async (student) =>
          void (await db.query('delete from auth.users where id = $1', [student])),
      }),
    'exchange-photos': (request) =>
      handleExchangePhoto(request, {
        studentOf,
        newPhoto: (student, place) =>
          'case' in place
            ? ask('new_case_photo_v1', { p_student: student, p_case: place.case })
            : ask('new_exchange_photo_v1', {
                p_student: student,
                p_exchange: place.exchange,
                p_item: place.item,
              }),
        photoStored: (photo) => ask('exchange_photo_stored_v1', { p_photo: photo }),
        photos: (student, place) =>
          'case' in place
            ? ask('case_photos_v1', { p_student: student, p_case: place.case })
            : ask('exchange_photos_v1', { p_student: student, p_exchange: place.exchange }),
        store: async (photo, bytes) => void privateFiles.set(photo, bytes),
        shortLinks: async (photos) =>
          photos.map(
            (photo) =>
              `${ownAddress}/storage/v1/object/sign/exchange-photos/${photo}.jpg?token=${sign(photo)}`,
          ),
      }),
  };

  const routes = {
    'POST /auth/v1/otp': async ({ email = '', create_user: mayBeNew = true }) => {
      const address = email.trim().toLowerCase();
      const { rows: known } = await db.query('select id from auth.users where email = $1', [
        address,
      ]);
      if (known.length === 0) {
        if (!mayBeNew) return refused(422, 'otp_disabled', 'Signups not allowed for otp');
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
    const { pathname, search, searchParams } = new URL(request.url, 'http://localhost');
    if (request.method === 'OPTIONS') return { status: 204 };
    const photo = /^\/storage\/v1\/object\/public\/listing-photos\/([\w-]+)\.jpg$/.exec(
      pathname,
    )?.[1];
    if (photo) return files.has(photo) ? { status: 200, file: files.get(photo) } : { status: 404 };
    const secretPhoto = /^\/storage\/v1\/object\/sign\/exchange-photos\/([\w-]+)\.jpg$/.exec(
      pathname,
    )?.[1];
    if (secretPhoto) {
      return searchParams.get('token') === sign(secretPhoto)
        ? { status: 200, file: privateFiles.get(secretPhoto) }
        : { status: 400 };
    }
    const sent = await buffer(request);
    const serverFunction = serverFunctions[/^\/functions\/v1\/([\w-]+)$/.exec(pathname)?.[1]];
    if (serverFunction) {
      const response = await serverFunction(
        new Request(`http://localhost${pathname}${search}`, {
          method: request.method,
          headers: {
            authorization: request.headers.authorization ?? '',
            'content-type': request.headers['content-type'] ?? '',
          },
          ...(request.method === 'POST' && { body: sent }),
        }),
      );
      return { status: response.status, body: await response.json() };
    }
    const body = JSON.parse(sent.toString() || '{}');
    const name = /^\/rest\/v1\/rpc\/(\w+)$/.exec(pathname)?.[1];
    if (name) return callFunction(name, body, userOf(request));
    const route = routes[`${request.method} ${pathname}`];
    return route ? route(body) : refused(404, 'not_found');
  }

  const server = createServer((request, response) => {
    answer(request)
      .catch((error) => refused(500, 'practice_backend', String(error)))
      .then(({ status, body, file }) => {
        response.writeHead(status, { ...headers, ...(file && { 'content-type': 'image/jpeg' }) });
        response.end(file ?? (body === undefined ? undefined : JSON.stringify(body)));
      });
  });
  // Only this computer can reach it.
  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve));
  ownAddress = `http://127.0.0.1:${server.address().port}`;

  return {
    url: ownAddress,
    /** For tests: what Stripe answers from now on. */
    stripe: {
      says: stripe.says,
      accounts: stripe.accounts,
      card: payments.card,
      bank: payments.bank,
      dispute: async (/** @type {Parameters<typeof payments.dispute>[0]} */ status) => {
        const dispute = payments.dispute(status);
        await ask('record_stripe_event_v1', {
          p_id: `evt_${crypto.randomUUID()}`,
          p_type: 'charge.dispute.updated',
          p_object_id: dispute,
          p_created_at: new Date(),
          p_livemode: false,
        });
      },
      changeBank: stripe.changeBank,
      endHolds: payments.endHolds,
    },
    /** For tests: our worker, as if its clock called now. Waiting tries are due at once. */
    work: async () => {
      await ask('plan_work_v1');
      await db.exec(`update app.jobs set run_at = now() where state = 'waiting'`);
      const workerSecret = 'a-practice-secret-of-the-worker-00';
      await handleWork(
        new Request('http://localhost', {
          method: 'POST',
          headers: { authorization: `Bearer ${workerSecret}` },
        }),
        {
          secret: workerSecret,
          plan: async () => undefined,
          claim: (most) => ask('claim_jobs_v1', { p_most: most }),
          finish: (id, attempt, problem) =>
            ask('finish_job_v1', { p_id: id, p_try: attempt, p_problem: problem }),
          work: {
            ...tasks(payments.stripe, ask),
            // The practice Stripe keeps no balance. tools/stripe/test-refunds.mjs compares with the real one.
            compare: async () => undefined,
            read_seller: async ({ account = '' }) =>
              saveAccountFacts(account, factsOf(stripe.read(account)), new Date()),
          },
        },
      );
    },
    /** What a person of our team does in the SQL editor of the database. */
    team: async (/** @type {string} */ sql, /** @type {unknown[]} */ values = []) =>
      void (await db.query(sql, values)),
    /** For tests: what our team sees in the database. */
    rows: async (/** @type {string} */ sql) => (await db.query(sql)).rows,
    close: async () => {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
      await db.close();
    },
  };
}
