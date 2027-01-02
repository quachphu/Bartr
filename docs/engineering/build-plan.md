# Build plan

What exists, what is missing, and the order we build it in. Screen IDs come from
[design-plan.md](../design/design-plan.md). Each part gets its own detailed plan in
`docs/superpowers/plans` before its first line of code.

## Where we are

| Area                | We have                                                                                                                                                                                                                                                      | Missing                                                                       |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| Design              | Every screen in Figma, tokens and 21 components in the code                                                                                                                                                                                                  | Components of later parts                                                     |
| Phone app           | Everything in the [feature map](../design/feature-map.md) that is marked as built: joining, listing, swap, gifts, buying, lending, meetup, code, chat, reviews, reports, earnings, own data, an update that is necessary, changed documents, sharing an item | Alerts on the phone, a swap with cash. A test on real phones                  |
| Backend             | Locked schemas, 1,200 and more database checks, offers, exchanges, loans, cases, ledger, jobs and a worker that does them                                                                                                                                    | A person who answers reports. Cleaning up old data, which waits for decisions |
| Payments            | Seller accounts, card holds, charges, refunds, disputes, loans, withdrawals and the company reserve. Tested in a sandbox, switched off                                                                                                                       | Stripe's answers to our questions, prices in the database, a real phone       |
| AI listing          | Photo storage, the AI function with limits and a switch, all screens. Tested with practice answers only                                                                                                                                                      | A key and a monthly limit, a test with 100 real photos                        |
| Website             | Home, about, impact, how it works, safety, campuses, press, help, policies, early access, contact, campus requests, private image, deleting an account, careers with four roles and applications, the page of a shared item                                  | Team, fees                                                                    |
| Staff tool          | Nothing                                                                                                                                                                                                                                                      | Reports, refunds and account review. Needed before launch                     |
| Checks              | Lint, types, tests, database, browser, security reading                                                                                                                                                                                                      | A robot on a real phone, load test, restore test                              |
| Running it for real | A hosted database project, still empty                                                                                                                                                                                                                       | Backups, error alerts, email sending, store accounts                          |

## How we start

**Status:** a proposal. The owner approves it before the first line of app code.

| Way to start                                       | Good                                                   | Bad                                                                  |
| -------------------------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------------- |
| All database, then all functions, then all screens | Tidy                                                   | Nobody can try anything until the end. Mistakes are found too late   |
| One part after the other, payments in the middle   | Every part can be tried                                | The stores and the launch wait for Stripe's answers                  |
| **Free exchanges first, money built next to them** | The full path works early. Stripe cannot stop a launch | The first store version earns nothing. Two kinds of work run at once |

We recommend the third way, for three reasons:

1. **Waiting takes longer than coding.** Google asks a new personal account for a test with 12 people for 14 days in a row,
   and then a review. That clock starts only when a useful app exists.
2. **A free exchange uses the same path as a sale:** item, offer, deal, meetup, code. Selling adds money to a path that
   already works on two phones.
3. **Money gets the longest test time.** It starts as soon as students exist in the database, and it stays in the sandbox.

The deal table has its payment states from the first day, so that money is added and nothing is rebuilt.

### Try the unknown things first

These four can change the plan, so we test them in the first two weeks with throwaway code.

| Question                                                        | How we find out                                  | If the answer is no                          |
| --------------------------------------------------------------- | ------------------------------------------------ | -------------------------------------------- |
| Does Stripe's form open and finish in our app on real phones?   | [Phone test](express-device-test.md)             | Stop and decide again with the owner         |
| Does the AI draft describe real clothes correctly?              | 100 photos from the team, also with missing tags | The manual form leads, AI is a small helper  |
| Do two phones finish a code scan with bad signal?               | A building with weak signal on campus            | Change the handoff design before we build it |
| Can an Apple or Google reviewer sign in without a campus email? | One review account, tried by a person outside    | The stores refuse the app                    |

The review account sees only example items. It can never reach a real student, and the backend enforces that.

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
| 11  | Ready for launch         | All                          | Load, restore and break-in tests pass, policies are approved, stores accept the app                                          |

### The order

The numbers are names, not the order. The order is:

| Weeks | Student path                                                               | Money, sandbox only                                                           | Outside the code                                         |
| ----- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------- |
| 1–2   | Part 1, and the four tests above                                           | Questions to Stripe                                                           | Accounts, lawyer, email service, early access page       |
| 3–4   | Part 2, then part 3                                                        | [Stripe plan](../superpowers/plans/2026-12-30-stripe-connect.md) tasks 1 to 3 | Find testers with Android phones                         |
| 5     | Part 5 without money: swap and give away                                   | Task 4: jobs, ledger, limits                                                  | Policies to the lawyer                                   |
| 6–7   | Parts 7 and 8. Part 9, only reports and account review. Production is made | Task 5: hold and charge                                                       | Store pages, privacy forms of both stores                |
| 8–9   | **Closed test with real students.** Fix what they find                     | Task 7: pay the seller, withdraw                                              | Google's 14 days. First version, without money, to Apple |
| 10–11 | Part 5 with money. Refunds in the staff tool                               | Task 8 without loans: refunds, disputes                                       | Ask Google for the public version                        |
| 12    | Part 11: load, restore and break-in tests                                  | Part 6, only if everything before it is finished                              | Rest of the website                                      |
| 13    | No new features. Only fixes                                                | Nothing new                                                                   | Launch list, who answers reports on which day            |

The money work needs part 1 (students) for tasks 1 to 4, and the deals from part 5 for tasks 5 to 8. Two pieces of work
never change the same files at the same time.

### If we are late

Cut in this order. Each line can be added later without rebuilding.

1. Borrowing. It also needs the most permissions.
2. Selling and swap cash, until Stripe says yes.
3. Ratings, saved searches, dark look on the website.
4. Website pages that are not needed by law or by a store.

**Never cut:** the 18+ check, privacy between students, reporting and blocking, deleting an account, the restore test, and
a person who reads reports.

## Every part follows the same path

1. Plan with exact files and tests. A person reads it.
2. Database change and its tests: wrong person, same moment, sent twice.
3. Function in `api`, then the screen from its Figma frame.
4. Look at it on a phone: light, dark, large text, no connection.
5. `npm run check`, `/code-review`, and `/security-review` for money, sign-in and private data.
6. One pull request. A person merges. A person sends the database change to the hosted project.

## What "production level" means here

Production level is a list of proofs, not a feeling. Targets with a star are proposals for the owner.

| Promise                                        | Proof                                                                                                 |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| A student never sees another student's data    | Every function has a test with the wrong person                                                       |
| One item goes to one person. Nobody pays twice | Tests with two requests in the same moment, and the same request sent twice                           |
| The money is always right                      | Every night the ledger adds up to zero and equals Stripe's report. If not, an alarm, and payouts stop |
| We can go back after a disaster                | A practiced restore in less than 4 hours\*                                                            |
| We see a problem before students write to us   | Error alerts, and a check from outside every 5 minutes\*                                              |
| A bad change is undone in minutes              | The old website and functions return with one step. Database changes add first and remove later       |
| It works on real phones                        | A robot uses the main paths after every merge. A person tests both phones before every release        |
| It is fast                                     | 95 of 100 feed requests in less than 1 second\*, with 100,000 items                                   |
| It survives launch day                         | A load test with 10 times\* the students we expect                                                    |
| It does not break                              | 99.5 of 100\* sessions end without a crash                                                            |
| A person answers                               | Every report reaches the staff tool and has a name next to it                                         |

## Before the first student from outside the team

This is **not** launch day. It is the first day of Google's closed test, because testers are real students with real data.

- [ ] Production exists, with daily backups, and one restore was practiced.
- [ ] The email service sends codes from our own domain.
- [ ] The privacy policy and the terms are approved and public, and list every company that receives data.
- [ ] The 18+ check, reporting, blocking and deleting an account work.
- [ ] A person reads reports every day.
- [ ] Error alerts arrive on a phone.
- [ ] Spending limits are on for the database, the AI and email.
- [ ] No real payment is possible. All three switches are off.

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

**Turning something off** needs only the database. **Turning something on for the first time** also needs a store update:
Apple does not allow hidden or switched-off features
([rule 2.5.19](https://developer.apple.com/app-store/review/guidelines/)). So the first store version does not contain the
screens for selling and borrowing. They come in an update that the reviewer can try. The tour,
the listing choices and the help pages of the first version talk only about what works.

## Before students join

Payments stay in the sandbox until the lines above are done. The places are in [environments.md](environments.md). The owner of the
project and the company decides everything marked `[DECIDE]`.

## Accounts and services we need

We have a domain (`bartrinc.com`) and a company email. We do **not** have an email sending service or an Apple Developer
account yet. **Week 1 is for asking, because these answers take the longest.** The order matters: the first row blocks others.

| Ask in week 1                                | How long it can take                                                | What waits for it                                  |
| -------------------------------------------- | ------------------------------------------------------------------- | -------------------------------------------------- |
| Legal company: yes or no, and its name       | The owner and a lawyer decide                                       | Store accounts as a company, live Stripe, policies |
| D-U-N-S number, a free company number        | Up to 5 business days, then up to 2 more until Apple sees it        | Apple and Google accounts as a company             |
| Apple Developer account                      | Days                                                                | Real iPhones, TestFlight, Apple Pay                |
| Google Play developer account                | Company check: up to 30 days. Personal: then 12 testers for 14 days | Android in the store                               |
| Stripe account activated, our questions sent | Unknown                                                             | Selling, borrowing                                 |
| A lawyer for the policies                    | Unknown                                                             | The first tester, then real money                  |
| An email sending service                     | A day, plus time to build trust in our address                      | Every sign-in outside the team                     |

**Plan for the slow way.** We prepare the 14-day test in any case. If the company account is ready earlier, we win time.

| Needed before             | What                                               | Why                                                    |
| ------------------------- | -------------------------------------------------- | ------------------------------------------------------ |
| Now, for the website      | A paid Vercel plan                                 | The free plan is only for personal, non-commercial use |
| Part 1                    | An Expo account                                    | Builds for real phones                                 |
| Part 2                    | A Claude API key with a monthly limit              | The AI draft. The key stays in the backend             |
| First tester from outside | A paid database plan, a second company for backups | Going back after a mistake, and a copy outside         |
| First tester from outside | An error alert service                             | We see a crash before the student writes               |

Sources, read on January 1, 2027: [Google's test rule](https://support.google.com/googleplay/android-developer/answer/14151465),
[Vercel's terms, part 4](https://vercel.com/legal/terms).

## The first ten working days

1. Early access page on the website. It is small, it uses the whole road from Figma to production once, and it finds testers.
2. Send all requests from the table above.
3. The four tests of unknown things.
4. Plan of part 1: exact files and tests. A person reads it.
5. Components in code: button, field, card, top bar, tab bar, message. Each in light, dark and large text.
6. Students, campus and the 18+ answer in the database, with the "wrong person" tests.
7. Sign-in with a school code, then the guest view and the tour.
8. Staging app on two real phones. The team uses it from that day on.
