# Build plan

What exists, what is missing, and the order we build it in. Screen IDs come from
[design-plan.md](../design/design-plan.md). Each part gets its own detailed plan in
`docs/superpowers/plans` before its first line of code.

## Where we are

| Area                | We have                                                                                         | Missing                                                     |
| ------------------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Design              | Every screen in Figma, tokens copied into the code                                              | Components in code                                          |
| Phone app           | It starts, session storage, Supabase client                                                     | Every real screen                                           |
| Backend             | Locked `app` and `api` schemas, tests, one health function                                      | Students, items, offers, deals, ledger, jobs, chat, reports |
| Payments            | Signed event receiver. Hold, charge, refund, seller setup and failed payout tested in a sandbox | Seller accounts, payments for real deals, withdrawals       |
| AI listing          | The plan                                                                                        | Photo storage, the AI function, a test set of real photos   |
| Website             | An empty page with security headers and browser tests                                           | All pages, contact and job forms                            |
| Staff tool          | Nothing                                                                                         | Reports, refunds and account review. Needed before launch   |
| Checks              | Lint, types, tests, database, browser, security reading                                         | A robot that uses the phone app, load test, restore test    |
| Running it for real | A hosted database project, still empty                                                          | Backups, error alerts, email sending, store accounts        |

## Parts

A part is finished when its last column is true on two real phones, not when the code is written.

| #   | Part                     | Screens                      | Finished when                                                                                                                |
| --- | ------------------------ | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| 1   | Components and joining   | A1–A6, G1–G5                 | A guest looks around. A student joins with a school code. One student cannot read another                                    |
| 2   | List an item             | B1–B8                        | A real item becomes a draft in under a minute, with AI and without it. Gifts and swaps without cash can be published         |
| 3   | Find                     | C1–C7                        | Search and filters are fast with 100,000 test items                                                                          |
| 4   | Earnings setup, payments | F5, F5a–F5g                  | The [Stripe plan](../superpowers/plans/2026-12-30-stripe-connect.md) passes its last task. Selling and lending open only now |
| 5   | Buy, swap, give away     | D1, D2, D4–D7, E1, E2, E4–E7 | Two phones finish each type. Two people cannot get the same item                                                             |
| 6   | Borrow and return        | D3, E8, E9                   | A loan, a late return, a missing item and a damage report end correctly. Stays switched off until Stripe and a lawyer agree  |
| 7   | Chat, alerts, ratings    | E3, E10, F6                  | A blocked person cannot write. An alert arrives once                                                                         |
| 8   | Trust and account        | F1–F4, F7–F9                 | Reporting, blocking and deleting an account work                                                                             |
| 9   | Staff tool               | Separate site                | Staff handle a report and a refund, and every action is recorded                                                             |
| 10  | Website                  | W                            | All pages and forms work. It can be built next to any other part                                                             |
| 11  | Ready for real students  | All                          | Load, restore and break-in tests pass, policies are approved, stores accept the app                                          |

Parts 1 to 6 depend on each other in this order. 7, 8 and 9 can start after 5.

## Every part follows the same path

1. Plan with exact files and tests. A person reads it.
2. Database change and its tests: wrong person, same moment, sent twice.
3. Function in `api`, then the screen from its Figma frame.
4. Look at it on a phone: light, dark, large text, no connection.
5. `npm run check`, `/code-review`, and `/security-review` for money, sign-in and private data.
6. One pull request. A person merges. A person sends the database change to the hosted project.

## What blocks real money

A finished design or finished code is **not** permission to take real payments. Each line below is a separate "yes" in writing.

| Before           | Who says yes | What                                                                                 |
| ---------------- | ------------ | ------------------------------------------------------------------------------------ |
| Any real payment | Stripe       | The business model, and what it asks Express sellers in live mode                    |
| Any real payment | Stripe       | If students without an SSN or ITIN can earn. Until then the app says "not available" |
| Any real payment | A person     | The [phone test](express-device-test.md) passed on both phones                       |
| Any real payment | The owner    | The [company reserve](payment-recovery.md#the-company-reserve) is paid in            |
| Any real payment | A lawyer     | Terms, refunds, debts of sellers, sales tax                                          |
| **Borrowing**    | Stripe       | Card holds, a new hold and a later charge for damage and loss                        |
| **Borrowing**    | A lawyer     | The borrowing rules, the consent and "no guarantee"                                  |

### Switches

`app.feature_flags` is a table in the database. The backend checks it in every function, and the app only hides what is off.

| Switch        | Off means                                                                                                       |
| ------------- | --------------------------------------------------------------------------------------------------------------- |
| `paid_deals`  | No selling, no swap cash. Giving away and swapping without cash work                                            |
| `borrowing`   | No "Lend" when listing, no borrow filter, no borrow page in the tour, no new loans. **Open loans end normally** |
| `new_sellers` | Nobody starts the earnings setup. Ready sellers continue                                                        |

All three are **off** in production until the lines above are done. `borrowing` needs `paid_deals`. So BARTR can open with swaps and gifts
first, then sales, then borrowing.

## Before students join

Everything runs in a sandbox until part 11. The places are in [environments.md](environments.md). The owner of the
project and the company decides everything marked `[DECIDE]`.

## Accounts and services we need

We have a domain (`bartrinc.com`) and a company email. We do **not** have an email sending service or an Apple Developer account yet. They do not stop parts 1
to 4: we test with the local inbox, the simulator and card payments.

| Needed before                 | What                                               | Why                                                            |
| ----------------------------- | -------------------------------------------------- | -------------------------------------------------------------- |
| First tester outside the team | An email sending service                           | Supabase's test email sends 2 an hour, only to our team        |
| Part 2                        | A Claude API key with a monthly limit              | The AI draft. The key stays in the backend                     |
| Part 1                        | An Expo account                                    | Builds for real phones                                         |
| First real iPhone             | Apple Developer account                            | Apple Pay needs a merchant ID, and TestFlight needs an account |
| Part 5                        | Google Play developer account                      | Google asks new accounts for a test period with real testers   |
| Part 4                        | An activated Stripe account                        | Only then can we read the real rules for sellers               |
| Part 11                       | A paid database plan, a second company for backups | Going back to any minute, and a copy outside                   |
| Part 11                       | Legal company name and owner, tax permit           | Live Stripe, stores, policies, sales tax                       |
