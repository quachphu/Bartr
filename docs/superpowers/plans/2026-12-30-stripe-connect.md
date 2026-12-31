# Stripe Connect Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A seller gets a Stripe account inside the app, a buyer pays for a deal, and the seller receives the money.

**Architecture:** Supabase Edge Functions talk to Stripe. The database holds the truth and a job list. No Stripe call happens inside a transaction. This is Path A of Stripe's guide: an existing app.

**Tech Stack:** Supabase Postgres and Edge Functions, `stripe` 23.4.0, `@stripe/stripe-react-native` 0.81.0, Expo.

**Spec:** [payments.md](../../engineering/payments.md) and the locked configuration below.

**Decision:** a seller sets up Stripe at the first cash-out. A buyer can pay before that. Reasons and risks are in the spec.

**Status:** waiting for a person's OK. Task 1 needs `app.users` from part 1 of the [build plan](../../engineering/build-plan.md). Tasks 5 to 8 need deals from part 5.

## Global Constraints

- Accounts v2 only. `dashboard: "express"`, `fees_collector: "application"`, `losses_collector: "application"`, configuration `recipient` with `stripe_balance.stripe_transfers`. These cannot be changed later.
- Separate charges and transfers with a `transfer_group`. Never `application_fee_amount`, `on_behalf_of`, the Charges API or the old `type` field.
- A transfer needs `configuration.recipient.capabilities.stripe_balance.stripe_transfers.status` to be `active`. Never use `charges_enabled` or the return page as proof.
- API version `2026-12-16.endive`, written in code. Webhook endpoints use the same version.
- Test keys only (`sk_test_`, `rk_test_`). A Stripe account id never comes from the phone.
- Amounts are whole cents from our own database. Every create call has an idempotency key from our own row id.
- Ask only for what Stripe needs now. Never set `collectionOptions` to `eventually_due`, and never write Stripe's amounts ($1,500, $3,000) in code.
- A live key works only when `APP_ENV` is `production`. A test key never works there.
- Every webhook checks its signature and stops when the secret is missing.

## What exists

| Found                                              | Use                                                                |
| -------------------------------------------------- | ------------------------------------------------------------------ |
| `supabase/functions/stripe-webhook`                | Extend. It handles normal events, not the short "thin" events      |
| `app.stripe_events`                                | Extend with the kind of event                                      |
| `tools/stripe/test-payments.mjs`                   | Holds, charges, refunds                                            |
| `tools/stripe/test-sellers.mjs`                    | Proves the timing: pay first, set up later, failed payout, dispute |
| `@stripe/stripe-react-native`                      | Has onboarding and the notification banner for the phone           |
| No user table, no checkout, no old Stripe accounts | Nothing to migrate                                                 |

**One difference from Stripe's guide:** it says to load Connect.js in a web page. Our sellers are in the phone
app, so we use the same onboarding part from Stripe's React Native package. The banner is in the package, but
Stripe's phone documentation lists only onboarding, payments and payouts. Task 3 tests the banner first. If it
fails, stop and ask.

## Files

| File                                                        | Job                                                             |
| ----------------------------------------------------------- | --------------------------------------------------------------- |
| `supabase/functions/_shared/stripe.ts`                      | One Stripe client, fixed API version                            |
| `supabase/functions/_shared/student.ts`                     | Who is calling, from the signed session                         |
| `supabase/functions/connect-session/{handler,index}.ts`     | Creates the seller account once, returns a client secret        |
| `supabase/functions/stripe-thin-webhook/{handler,index}.ts` | Receives account events                                         |
| `supabase/functions/worker/{handler,index}.ts`              | Takes jobs: hold, capture, cancel, transfer, refund, renew hold |
| `supabase/migrations/*_payout_accounts.sql`                 | `app.payout_accounts`                                           |
| `supabase/migrations/*_jobs.sql`                            | `app.jobs`, claim and finish functions                          |
| `supabase/migrations/*_ledger.sql`                          | Double-entry ledger, including a tax account                    |
| `supabase/migrations/*_payments.sql`                        | `app.payments`                                                  |
| `apps/mobile/src/features/money/`                           | Balance, set up payouts, cash-out (F5)                          |
| `apps/mobile/src/features/checkout/`                        | Payment sheet (D1) and payment problem (D7)                     |

## Review Focus

1. A student sells for months and never sets up payouts: nothing fails, reminders go out, and staff see the money before Stripe's 2-year limit. (Task 7)
2. A student taps "Begin" twice on slow Wi-Fi: one Stripe account, not two. (Task 1)
3. Events arrive in the wrong order: an old "not ready" must not replace a newer "ready". (Task 2)
4. The hold ends one minute before both scan: no handoff without money, and a clear message. (Task 6)
5. Stripe takes the money but our worker stops before saving: the retry finds it and does not charge again. (Task 5)
6. A refund after the seller already cashed out: the transfer is reversed, and a debt is visible to staff. (Task 8)

## Tasks

### Task 1: Create the seller account once

**Files:** Create `_shared/stripe.ts`, `_shared/student.ts`, `connect-session/`, `*_payout_accounts.sql`. Test: `supabase/tests/database/payout_accounts.test.sql`, `supabase/functions/tests/connect-session.test.ts`.

**Interfaces — produces:**

- Table `app.payout_accounts(user_id uuid primary key, stripe_account_id text unique, transfers_status text not null default 'none', needs_attention boolean not null default false, stripe_updated_at timestamptz)`
- `api.save_payout_account_v1(p_user_id uuid, p_stripe_account_id text) returns text`, service role only. It returns the account that is saved, also when another request was first.
- `POST /functions/v1/connect-session` returns `{ clientSecret: string }`

- [ ] Write database tests: the second save returns the first account; a student cannot run the function (`42501`); `security_problems()` is empty.
- [ ] Write handler tests: no session gives 401; the created account equals the locked configuration exactly; the idempotency key is `payout-account:<user id>`; two calls create one account; an account id in the request body is ignored; a Stripe connection error gives 503 and no details.
- [ ] See them fail. Build. The account session enables `account_onboarding` and `notification_banner`. Prefill email, legal name, BARTR's website, country `US` and entity type `individual`. The account is created at the first tap on **Begin** (F5a), never when a student joins.
- [ ] Test `_shared/stripe.ts`: `sk_live_` with `APP_ENV=staging` stops the function, `sk_test_` with `APP_ENV=production` stops it too.
- [ ] `npm run check`. Commit.

### Task 2: Know when a seller is ready

**Files:** Create `stripe-thin-webhook/`. Modify `_shared/stripe.ts`, `supabase/config.jsonc`. Test: `stripe-thin-webhook.test.ts`, `payout_accounts.test.sql`.

**Interfaces — produces:** `api.update_payout_account_v1(p_stripe_account_id text, p_transfers_status text, p_needs_attention boolean, p_seen_at timestamptz) returns boolean`

- [ ] Write tests for `v2.core.account.updated`, `v2.core.account[requirements].updated` and `v2.core.account[configuration.recipient].capability_status_updated`: each asks Stripe for the account and saves its state; an older `p_seen_at` changes nothing; a wrong signature gives 400; a missing secret stops the function when it starts.
- [ ] See them fail. Build with `parseEventNotificationAsync`. This endpoint has its own secret, `STRIPE_THIN_WEBHOOK_SECRET`.
- [ ] `npm run check`. Commit.

### Task 3: Set up payouts in the app

**Files:** Create `apps/mobile/src/features/money/{payout-setup,payout-banner,use-payout-status}.tsx`. Test: `apps/mobile/test/payout-setup.test.tsx`.

- [ ] Test first on a phone build that `ConnectNotificationBanner` loads for a sandbox seller. If not, stop and ask.
- [ ] Write tests: not started, not finished, being checked, more details (F5c), ID photo or not confirmed (F5d), ready, no connection. Closing the form without finishing never shows "ready".
- [ ] Build from the Figma frame F5 with our colors. After closing, ask our backend for the state.
- [ ] A person finishes onboarding on the simulator with Stripe's test identity. The state becomes `active`. Commit.

### Task 4: Jobs and ledger

**Files:** Create `*_jobs.sql`, `*_ledger.sql`, `worker/`. Test: `jobs.test.sql`, `ledger.test.sql`, `worker.test.ts`.

**Interfaces — produces:** `app.add_job(p_kind text, p_dedupe text, p_payload jsonb)`, `api.claim_jobs_v1(p_limit int)`, `api.finish_job_v1(p_id bigint, p_error text)`, `app.post_entry(p_kind text, p_ref text, p_lines jsonb) returns boolean`

- [ ] Write tests: the same job is added once; two workers never get the same job; a job from a stopped worker comes back; after 10 failures it waits for a person.
- [ ] Write tests: an entry that does not add up to zero is refused; no line can be changed or deleted; the same `(kind, ref)` posts once; a student's balance cannot go below zero.
- [ ] See them fail. Build. `npm run check`. Commit.

### Task 5: Hold and charge

**Files:** Create `*_payments.sql`, `apps/mobile/src/features/checkout/`. Modify `worker/`, `stripe-webhook/`. Test: `payments.test.sql`, `worker.test.ts`, `checkout.test.tsx`, `tools/stripe/test-payments.mjs`.

**Interfaces — produces:** `app.payments(id uuid, exchange_id uuid, kind text, payment_intent_id text unique, item_cents bigint, fee_cents bigint, tax_cents bigint, total_cents bigint, status text, capture_before timestamptz)`, where `kind` is `price` or `damage_hold`

- [ ] Write tests: the total is calculated in the database; the phone cannot send an amount; `transfer_group` is the exchange id; a retry after a lost answer finds the same payment.
- [ ] Write tests for `payment_intent.succeeded` and `payment_intent.payment_failed`: the ledger gets one entry; a refused card shows Stripe's reason in our words with "Try another way to pay".
- [ ] See them fail. Build. Run `npm run test:stripe`. Commit.

### Task 6: Borrow with a hold that renews

**Files:** Modify `worker/`, `*_payments.sql`. Test: `worker.test.ts`, `tools/stripe/test-payments.mjs`.

- [ ] Write tests: a new hold is placed 2 days before `capture_before`, then the old one is released; a refused renewal alerts both people and charges nothing; damage takes only the approved part; an ended hold blocks the handoff.
- [ ] See them fail. Build. Run `npm run test:stripe`. Commit.

### Task 7: Cash-out

**Files:** Modify `worker/`, `stripe-webhook/`, `features/money/`. Test: `cash_out.test.sql`, `worker.test.ts`, `cash-out.test.tsx`.

**Interfaces — produces:** `api.request_cash_out_v1(p_amount_cents bigint, p_key uuid) returns jsonb`

- [ ] Write tests: a sale enters the balance when the seller has no Stripe account; the balance limit stops new offers and nothing else; a payment with an open report cannot be cashed out, the rest can.
- [ ] Write a daily job and its test: reminders after 6 and 11 months, and a list for staff of money older than 18 months.
- [ ] Write tests: every transfer uses `source_transaction` and stays inside the amount of that payment; refused unless the state is `active`; two taps move the money once; a refused transfer returns the money to the balance; `payout.failed` returns the amount and the fee, saves the reason, and shows F5e.
- [ ] See them fail. Build. Commit.

### Task 8: Refunds, disputes and the full run

**Files:** Modify `worker/`, `stripe-webhook/`, `tools/stripe/test-payments.mjs`. Create `docs/engineering/payments-runbook.md`.

- [ ] Write tests for `charge.refunded` and `charge.dispute.created`: one ledger entry each; the seller's part comes back **first** with a transfer reversal, then the buyer is refunded; money the seller no longer has becomes a debt that staff can see.
- [ ] Write a daily comparison between Stripe and the ledger. A planted difference of one cent is found.
- [ ] Run `stripe listen` with both endpoints. Finish Stripe's list: one seller `active`, one payment, one refund, one dispute with card `4000000000000259`, and the money in the right place.
- [ ] Write the runbook: replay an event, find a payment, return money, and what a person must do before live mode, including **manual payouts for BARTR's own Stripe balance**.
- [ ] `/security-review`. Commit.
