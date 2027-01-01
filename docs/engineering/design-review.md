# System design review

The drawings (13 diagrams) and the first database sketch were made before several decisions. This page compares them
with what we build. **When they differ, the right column wins.**

## What stays

One database and one backend program with clear parts. Slow work goes through a `jobs` table. Money is written in a ledger
that always adds up to zero. Stripe messages go through an inbox. Every change carries an idempotency key. Three walls: the
front door, the backend, and the database itself. Three places: computer, staging, production.

**Why one program and not many small services?** Three people cannot run many services. One database can lock an item, write the
money and save the job in one step, which is exactly where marketplaces fail. The parts are separate inside, so one can move out
later.

## What changed

| Subject              | Drawing or sketch                                    | We build                                                                                   |
| -------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Login                | Apple, Google or personal email, plus a school email | Only the school email with a 6-digit code, as Figma shows. Fewer steps and nothing to link |
| Tables and the phone | The phone may read some tables                       | No table is open. The phone calls functions in `api`                                       |
| Price rules          | Numbers inside the code                              | Settings in the database, so a person can change them without a new app                    |
| Highest item value   | Higher in the sketch                                 | The limit in [limits](payment-recovery.md)                                                 |
| Loans                | Days, up to a month                                  | Hours, at most 72, with an exact return time. See [borrowing rules](borrowing-rules.md)    |
| Deal steps           | Ends at the handoff                                  | Loans add the return, "Accept and complete", "Inspect later" and the decision of a person  |
| Student money        | Kept as a balance of BARTR                           | Paid to the student's own Stripe account. We call it earnings. See [payments](payments.md) |
| A second AI company  | Used when the first one is down                      | Not decided and not tested. The manual form is the backup                                  |
| Functions            | Some without a fixed `search_path`                   | Always fixed, and a test fails without it                                                  |

## Is it strong enough?

| Question                        | Answer                                                                                                  |
| ------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Can we change it safely?        | Yes. Functions have versions, so an old app keeps working. Tests run on a real database on every change |
| What if many students come?     | First a bigger database, then a copy for reading, then one part per campus. Every table has `campus_id` |
| What if Stripe or the AI stops? | Jobs wait and try again. Free exchanges continue                                                        |
| What if the database is lost?   | Point-in-time recovery and a nightly copy at another company. **Not set up yet; needs a paid plan**     |
| Do we see problems?             | **Not yet.** Error reports come before the first real student                                           |
| Who is on call?                 | **Not decided.** One person per week is enough at the start                                             |
