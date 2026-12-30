---
paths:
  - 'supabase/migrations/**'
  - 'supabase/tests/**'
---

# Database

Full reasons: `docs/engineering/database-rules.md`. Load the skill `supabase-postgres-best-practices` first.

- Write the test in `supabase/tests/database` first and see it fail. Run `npm run test:db`.
- Tables go in `app`. Functions for the phone go in `api`, with a version: `feed_v1`.
- Every table: `enable row level security`, an owner check, `campus_id` when it holds student data.
- Every `security definer` function: `set search_path = ''`, and it checks `auth.uid()` itself.
- Grant each function to one role by name. Never to `public`.
- Money is `bigint` in whole cents and the column name ends in `_cents`. Never float, numeric or money.
- Two people can press at the same moment. Protect it with a constraint or a row lock, and test it.
- A function that changes something takes an idempotency key, so sending it twice changes it once.
- No call to Stripe, AI, email or push inside a transaction. Add a job; a worker makes the call.
- Never edit a migration that is on `main`. Add a new one.
