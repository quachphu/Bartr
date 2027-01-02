# Stripe Connect Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A student finishes the earnings setup before earning, a buyer pays for a deal, and the seller receives the money after the report time.

**Architecture:** Supabase Edge Functions talk to Stripe. The database holds the truth and a job list. No Stripe call happens inside a transaction. This is Path A of Stripe's guide: an existing app.

**Tech Stack:** Supabase Postgres and Edge Functions, `stripe` 23.4.0, `@stripe/stripe-react-native` 0.81.0, Expo.

**Spec:** [seller-accounts.md](../../engineering/seller-accounts.md), [payments.md](../../engineering/payments.md), [payment-recovery.md](../../engineering/payment-recovery.md), [express-device-test.md](../../engineering/express-device-test.md), [borrowing-rules.md](../../engineering/borrowing-rules.md) and the locked configuration below.

**Decision (December 31, 2026):** earnings setup comes **before** anything that can earn money. Express stays. No wallet, no late fee, no loan extension, no guarantee. Borrowing is behind a flag.

**Status:** approved for the sandbox on January 1, 2027. Everything stays behind switches that are off. Task 1 needs `app.users` from part 1 of the [build plan](../../engineering/build-plan.md). Tasks 5 to 8 need deals from part 5.

## Global Constraints

- Accounts v2 only. `dashboard: "express"`, `fees_collector: "application"`, `losses_collector: "application"`, configuration `recipient` with `stripe_balance.stripe_transfers`. These cannot be changed later.
- Separate charges and transfers with a `transfer_group`. Never `application_fee_amount`, `on_behalf_of`, the Charges API or the old `type` field.
- A transfer needs `configuration.recipient.capabilities.stripe_balance.stripe_transfers.status` to be `active`. Never use `charges_enabled` or the return page as proof.
- API version `2026-12-16.endive`, written in code. Webhook endpoints use the same version.
- Test keys only (`sk_test_`, `rk_test_`). A Stripe account id never comes from the phone.
- Amounts are whole cents from our own database. Every create call has an idempotency key from our own row id.
- One rule, one function: `app.earning_status`. **Ready** = `stripe_transfers` and `payouts` are `active` and no requirement waits for the student, also not an `eventually_due` one. _Start_ needs ready. _Finish_ needs both `active`. _Send_ needs transfers `active`. New and old sellers have the same rule.
- No text, event or column says "verified" or "identity confirmed" for earnings. The word is `ready`. Ask for all of it at once: `collectionOptions: { fields: 'eventually_due' }`.
- Our code never writes an SSN, an ITIN or a birthday to Stripe. Only Stripe's form does. A test checks this.
- Never write an amount at which Stripe asks for more in code or on a screen.
- Only standard card holds. The borrower confirms the hold in the app at the pickup. All times come from `capture_before`.
- No job may take money from a loan hold without a saved decision: a person, an amount and a reason.
- A refund to a buyer never waits for a transfer reversal. Costs and losses come from `company_reserve`, never from `student_payable`.
- A live key works only when `APP_ENV` is `production`. A test key never works there.
- Every webhook checks its signature and stops when the secret is missing.

## What exists

| Found                                              | Use                                                                                         |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `supabase/functions/stripe-webhook`                | Extend. It handles normal events, not the short "thin" events                               |
| `app.stripe_events`                                | Extend with the kind of event                                                               |
| `tools/stripe/test-payments.mjs`                   | Holds, charges, refunds, a refused second hold, taking a part once                          |
| `tools/stripe/test-sellers.mjs`                    | Express before the form. A **stand-in** for a finished seller: refunds, debt, failed payout |
| `@stripe/stripe-react-native`                      | Has onboarding and the notification banner for the phone                                    |
| No user table, no checkout, no old Stripe accounts | Nothing to migrate                                                                          |

**One difference from Stripe's guide:** it says to load Connect.js in a web page. Our sellers are in the phone
app, so we use the same onboarding part from Stripe's React Native package. The banner is in the package, but
Stripe's phone documentation lists only onboarding, payments and payouts. Task 3 tests the banner first. If it
fails, stop and ask.

## Files

| File                                                        | Job                                                               |
| ----------------------------------------------------------- | ----------------------------------------------------------------- |
| `supabase/functions/_shared/stripe.ts`                      | One Stripe client, fixed API version                              |
| `supabase/functions/_shared/student.ts`                     | Who is calling, from the signed session                           |
| `supabase/functions/connect-session/{handler,index}.ts`     | Creates the seller account once, returns a client secret          |
| `supabase/functions/stripe-thin-webhook/{handler,index}.ts` | Receives account events                                           |
| `supabase/functions/worker/{handler,index}.ts`              | Takes jobs: capture, cancel, transfer, payout, refund, late loans |
| `supabase/migrations/*_payout_accounts.sql`                 | `app.payout_accounts`                                             |
| `supabase/migrations/*_jobs.sql`                            | `app.jobs`, claim and finish functions                            |
| `supabase/migrations/*_ledger.sql`                          | Double-entry ledger, including a tax account                      |
| `supabase/migrations/*_payments.sql`                        | `app.payments`                                                    |
| `supabase/migrations/*_flags_and_limits.sql`                | `app.feature_flags`, `app.limits`                                 |
| `supabase/migrations/*_loans.sql`                           | `app.loans`, `app.loan_decisions`                                 |
| `apps/mobile/src/features/money/`                           | Earnings, verification, withdraw (F5)                             |
| `apps/mobile/src/features/checkout/`                        | Payment sheet (D1) and payment problem (D7)                       |

## Review Focus

1. Stripe pauses a seller between the offer and the handoff: no handoff and no charge. After the handoff: the buyer keeps the item and the seller's part waits. (Tasks 2 and 7)
2. A student taps "Begin" twice on slow Wi-Fi: one Stripe account, not two. (Task 1)
3. Events arrive in the wrong order: an old "not ready" must not replace a newer "ready". (Task 2)
4. The hold ends one minute before both scan: no handoff without money, and a clear message. (Task 6)
5. Stripe takes the money but our worker stops before saving: the retry finds it and does not charge again. (Task 5)
6. A refund after the seller already withdrew: the buyer is paid in full at once, and the seller's debt is visible to staff. (Task 8)
7. Borrowing is switched off while a loan is open: no new loans, and the open one still ends correctly. (Task 6)

## Tasks

> **Built, January 2027, different from the plan in three names.** The server sends Stripe's _facts_ and the database decides the state
> (`app.earning_state`), so the rule exists once. `earnings-check` is a third function: it asks Stripe when the form closes and before an
> action that needs "ready". The screens are in `apps/mobile/src/features/money`. The phone test is still open.

### Task 1: Create the seller account once

**Files:** Create `_shared/stripe.ts`, `_shared/student.ts`, `connect-session/`, `*_payout_accounts.sql`. Test: `supabase/tests/database/payout_accounts.test.sql`, `supabase/functions/tests/connect-session.test.ts`.

**Interfaces — produces:**

- Table `app.payout_accounts(user_id uuid primary key, stripe_account_id text unique, dashboard text not null, state text not null default 'not_started', deadline timestamptz, stripe_updated_at timestamptz)`, where `state` is one of `not_started`, `not_finished`, `checking`, `ready`, `action_needed`, `paused`, `not_available`
- `app.earning_status(p_user_id uuid) returns table(state text, can_start boolean, can_finish boolean, can_send boolean)`, the only place that answers this question
- `api.save_payout_account_v1(p_user_id uuid, p_stripe_account_id text) returns text`, service role only. It returns the account that is saved, also when another request was first.
- `POST /functions/v1/connect-session` returns `{ clientSecret: string }`

- [x] Write database tests: the second save returns the first account; a student cannot run the function (`42501`); `security_problems()` is empty.
- [x] Write handler tests: no session gives 401; the created account equals the locked configuration exactly; the idempotency key is `payout-account:<user id>`; two calls create one account; an account id in the request body is ignored; a Stripe connection error gives 503 and no details.
- [x] See them fail. Build. The account session enables `account_onboarding` and `notification_banner`. Prefill email, legal name, BARTR's website, country `US` and entity type `individual`. The account is created at the first tap on **Begin** (F5a), never when a student joins. Save the dashboard type with the account.
- [x] Test `_shared/stripe.ts`: `sk_live_` with `APP_ENV=staging` stops the function, `sk_test_` with `APP_ENV=production` stops it too.
- [x] `npm run check`. Commit.

### Task 2: Know when a student may earn

**Files:** Create `stripe-thin-webhook/`. Modify `_shared/stripe.ts`, `supabase/config.jsonc`. Test: `stripe-thin-webhook.test.ts`, `payout_accounts.test.sql`.

**Interfaces — produces:** `api.update_payout_account_v1(p_stripe_account_id text, p_state text, p_deadline timestamptz, p_seen_at timestamptz) returns boolean`, and `stateOf(account): State` in `_shared/stripe.ts`

- [x] Write tests for `v2.core.account.updated`, `v2.core.account[requirements].updated` and `v2.core.account[configuration.recipient].capability_status_updated`: each asks Stripe for the account and saves its state; an older `p_seen_at` changes nothing; a wrong signature gives 400; a missing secret stops the function when it starts.
- [x] Write tests for `stateOf`: both capabilities `active` but a birthday still `eventually_due` is `not_finished` for a new seller and `action_needed` for a seller who was ready before, and **both** have `can_start = false`; `pending` is `checking`; an entry that waits for Stripe does not block; `restricted` is `paused` with `can_finish = false`; no answer from Stripe refuses start and finish.
- [x] (With task 5, when an item can be sold) Write database tests: without `can_start` a listing to sell or lend stays a draft and an offer that pays this student cannot be accepted; without `can_finish` the handoff is refused; with `can_finish` only, an accepted deal ends normally and the listing is hidden, not deleted. Buying, borrowing, a gift and a swap without cash work.
- [x] See them fail. Build with `parseEventNotificationAsync`. This endpoint has its own secret, `STRIPE_THIN_WEBHOOK_SECRET`.
- [x] `npm run check`. Commit.

### Task 3: Verification in the app

**Files:** Create `apps/mobile/src/features/money/{payout-setup,payout-banner,use-payout-status}.tsx`. Test: `apps/mobile/test/payout-setup.test.tsx`.

- [ ] Test first on a phone build that `ConnectNotificationBanner` loads for a sandbox seller. If not, stop and ask.
- [x] Write tests: one screen for each state, and no connection. Closing the form without finishing never shows "Ready to earn". The draft is still there after each path.
- [ ] Count where students stop: started, sign-in opened, sign-in done, finished. No personal details in these numbers.
- [ ] Tax forms and the Express Dashboard open in the phone's browser, not inside an app window.
- [x] Build from the Figma frame F5 with our colors. After closing, ask our backend for the state.
- [ ] A person does the whole [phone test](../../engineering/express-device-test.md) on a real iPhone and a real Android phone with our development build. All 13 lines pass, and the results are in that file. Without this, tasks 5 to 8 do not start. Commit.

### Task 4: Jobs, ledger, flags and limits

> **Built, January 2027.** One migration, `money_base`. `finish_job_v1` also takes the number of the try, so a worker that was too slow cannot
> finish the work of the next one. `plan_work_v1` reads sellers again each hour or day. Student accounts are numbers without a foreign key, so the
> books stay when a student leaves.

**Files:** Create `*_jobs.sql`, `*_ledger.sql`, `worker/`. Test: `jobs.test.sql`, `ledger.test.sql`, `worker.test.ts`.

**Interfaces — produces:** `app.add_job(p_kind text, p_dedupe text, p_payload jsonb)`, `api.claim_jobs_v1(p_limit int)`, `api.finish_job_v1(p_id bigint, p_error text)`, `app.post_entry(p_kind text, p_ref text, p_lines jsonb) returns boolean`

- [x] Write tests: the same job is added once; two workers never get the same job; a job from a stopped worker comes back; after 10 failures it waits for a person.
- [x] Write tests: an entry that does not add up to zero is refused; no line can be changed or deleted; the same `(kind, ref)` posts once; a student's payable money cannot go below zero, and a debt is its own account; a Stripe cost or a loss can only be booked against company accounts, never `student_payable`.
- [x] Write tests for `app.reserve_status()`: green, yellow and red; red refuses new paid deals and allows refunds and withdrawals; student money that is not covered stops all new payments.
- [x] (Money limits of a deal come with task 5) Write tests: `borrowing` is off by default; a flag is read in the database, so an old app cannot go around it; limits come from `app.limits`, and the error says which limit.
- [x] See them fail. Build. `npm run check`. Commit.

### Task 5: Hold and charge

> **Built on the server, January 2027.** The states are `waiting, held, taking, charged, releasing, released, ended`. Three functions: `payment`
> opens the payment sheet, `payment-check` asks Stripe when it closes, and `handoff` checks the code and takes the money before both phones say
> "done". The worker finishes what a phone or a function did not. Kind `damage_hold` comes with task 6. Swap cash and price suggestions come
> after the first sale works on real phones. The screens are the next pull request.

**Files:** Create `*_payments.sql`, `apps/mobile/src/features/checkout/`. Modify `worker/`, `stripe-webhook/`. Test: `payments.test.sql`, `worker.test.ts`, `checkout.test.tsx`, `tools/stripe/test-payments.mjs`.

**Interfaces — produces:** `app.payments(id uuid, exchange_id uuid, kind text, payment_intent_id text unique, item_cents bigint, fee_cents bigint, tax_cents bigint, total_cents bigint, status text, capture_before timestamptz)`, where `kind` is `price` or `damage_hold`

- [x] The buyer confirms the payment in the app after the offer is accepted. The server never places this hold alone.
- [x] Write tests: the total is calculated in the database; the phone cannot send an amount; `transfer_group` is the exchange id; a retry after a lost answer finds the same payment.
- [x] Write tests for `payment_intent.succeeded` and `payment_intent.payment_failed`: the ledger gets one entry; a refused card shows Stripe's reason in our words with "Try another way to pay".
- [x] See them fail. Build. Run `npm run test:stripe`. Commit.

### Task 6: A loan of at most 72 hours

**Files:** Modify `worker/`, `*_payments.sql`. Test: `worker.test.ts`, `tools/stripe/test-payments.mjs`.

- [x] Write tests: a loan longer than 72 hours, a value above $100, a second active loan of a new user and a change of the return time are refused by the database; less than the loan length + 90 hours until `capture_before` blocks the handoff.
- [x] Write tests: "accept and complete" releases the hold and refuses a later damage report; "inspect later" keeps the hold; no choice is "inspect later"; 48 hours without a report completes the loan.
- [x] Write tests: 24 hours overdue opens one missing item case; an item that comes back closes it; a late return with less than 90 hours asks for a new hold; "I am here" with photos stops the case.
- [x] Write tests with a changed clock: 36, 24, 12 and 6 hours before `capture_before`. A refused new hold keeps the old one. Without a saved decision the last step **releases**, also when the item is missing. Only the decided part is taken, once.
- [x] Write tests: after the hold ended, a charge needs a decision, a message and 48 hours; a refused charge becomes a debt of the borrower, and nothing is paid to the lender from company or student money.
- [x] See them fail. Build. Run `npm run test:stripe`. Commit. Files: `*_loans.sql`, `*_loan_decisions.sql`, `tools/stripe/test-loans.mjs`.
- [x] The screens 10.01 to 11.34, in `features/exchanges/loan-*.tsx`, `features/offers/` and `features/listing/`. Test: `apps/mobile/e2e/borrowing.spec.ts`.

### Task 7: Transfer and withdraw

**Files:** Modify `worker/`, `stripe-webhook/`, `features/money/`. Test: `cash_out.test.sql`, `worker.test.ts`, `cash-out.test.tsx`.

**Interfaces — produces:** `api.request_withdrawal_v1(p_key uuid, p_cents bigint, p_cost_cents bigint) returns jsonb`

- [x] Write tests: nothing is transferred before the report time ends; an open report stops only its own payment; a paused seller's part waits and is sent when transfers are `active` again.
- [ ] Test first with a finished Express seller that our API may create a payout. We proved it only for the other account type. If not, use `ConnectPayouts` and ask.
      Found in the sandbox: an unfinished Express seller gets "no money", not "not allowed". Line 10 of the phone test is the last proof.
- [x] Write a daily job and its test: reminders after 6 and 11 months, and a list for staff of money older than 18 months.
- [x] Write tests: every transfer uses `source_transaction` and stays inside the amount of that payment; two taps withdraw once; the payout schedule is `manual`; the withdrawal cost is shown first and taken from the earnings, never from the rental price line; `payout.failed` returns the amount and the fee, saves the reason, and shows F5e.
- [x] See them fail. Build. Commit. The screens 15.01 to 15.34 are built too.

### Task 8: Refunds, disputes and the full run

**Files:** Modify `worker/`, `stripe-webhook/`, `tools/stripe/test-payments.mjs`. Create `docs/engineering/payments-runbook.md`.

- [x] Write tests for `charge.refunded` and `charge.dispute.created`: one ledger entry each; the reversal is asked first, and the buyer is refunded **also when it fails**; what is missing becomes a debt, and new earnings pay it first.
- [x] Write tests for `refund.failed` and a refund that stays `pending`: the money stays the buyer's, and staff get an alert.
- [x] Write a daily comparison between Stripe and the ledger. A planted difference of one cent is found.
- [x] Run `stripe listen` with both endpoints. Finish Stripe's list: one seller `active`, one payment, one refund, one dispute with card `4000000000000259`, and the money in the right place.
      `tools/stripe/test-messages.mjs` does it each time. The seller is a stand-in, because only a person can finish an Express account.
- [x] Write the runbook: replay an event, find a payment, return money, and what a person must do before live mode, including **manual payouts for BARTR's own Stripe balance**.
- [x] `/security-review`. Commit. It found one problem: a missing code could complete a swap or a gift. Fixed, with a test.
