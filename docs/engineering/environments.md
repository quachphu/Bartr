# Environments

An environment is one complete copy of BARTR: database, payments, app and website. We use three places, and
only two of them are hosted.

|                | Local                       | Staging                                    | Production                      |
| -------------- | --------------------------- | ------------------------------------------ | ------------------------------- |
| For            | Writing code, every check   | Trying a merged change on real phones      | Real students                   |
| Database       | On the laptop and in GitHub | The hosted project we have today           | A second project, created later |
| Stripe         | The sandbox                 | Its own sandbox                            | Live mode                       |
| App            | Development build           | "BARTR Staging", installed next to BARTR   | "BARTR" in the stores           |
| Website        | `localhost`                 | Vercel preview                             | Vercel production, our domain   |
| People in it   | Made up                     | Made up, and our team                      | Real                            |
| Who changes it | Anyone                      | A person, after the pull request is merged | A person, after staging works   |

## Do we need a hosted "dev" project?

**No.** Each laptop already has its own database, and every pull request gets a new one in GitHub. A third
hosted project would cost work and would soon be different from the others.

## When do we create production?

Before the first real student, and long enough before to test a restore. The first real student is a tester in the
[closed test](build-plan.md#before-the-first-student-from-outside-the-team), not a customer on launch day. Not now. An empty production
project protects nobody, and the free plan pauses a project after one week without use.

| Plan fact, checked December 2026                   | What it means for us                                               |
| -------------------------------------------------- | ------------------------------------------------------------------ |
| Free: 2 active projects, paused after a quiet week | Good for staging. Never for real students                          |
| Free: no backups to download                       | Staging may be lost. So it never holds anything we need            |
| Pro: from $25 a month, 7 days of daily backups     | The smallest plan for production                                   |
| One organization has one plan                      | Production gets its own organization. Staging can stay free        |
| Going back to any minute costs extra               | Decide before real money. Daily backups can lose one day of orders |

Source: [Supabase pricing](https://supabase.com/pricing) and
[managing environments](https://supabase.com/docs/guides/deployment/managing-environments).

## Rules

1. Real student data never leaves production. No copy to staging, and no copy to a laptop.
2. Each place has its own keys. A key is never used in two places.
3. Nobody changes a hosted database by hand in the dashboard. Every change is a migration file.
4. Live Stripe keys exist only in production. The backend stops when it finds a live key anywhere else, or a
   test key in production. (Task 1 of the [Stripe plan](../superpowers/plans/2026-12-30-stripe-connect.md))
5. Staging always gets a change first.

## Try the app on one computer

Terminal 1 starts the practice backend. It needs no Docker and no internet, runs the real database functions, sends no email, and
prints the sign-in code. It forgets everything when it stops.

```bash
npm run dev:backend
```

Terminal 2 starts the app. Write the address from terminal 1 in `apps/mobile/.env.local` once.

```bash
npm run mobile
```

`npm run dev:backend -- --everything` also switches on payments and borrowing, with made-up prices, to look at those screens.
The practice backend is not Supabase. GitHub runs the database tests on the real one.

## Open joining on a hosted project

Nobody can join until a person does all of this. Each line is a wall on purpose.

1. Authentication > Hooks: switch on "Before user created" with the function `app.before_user_created`.
2. Authentication > Emails: our own email service, a code of 6 digits, valid for 10 minutes.
3. Authentication > Rate limits. **Open question:** many students share one network address on campus, so a low limit
   per address can lock out a whole building. Test it on the campus Wi-Fi before the launch.
4. Add the approved policies to `app.policy_versions`, the approved meetup places to `app.campus_places`, and open the campus
   in `app.campuses`.

## Send a change to staging

A person does this after the merge. Claude is blocked from these commands.

```bash
npx supabase link
npx supabase db push --remote --dry-run
npx supabase db push --remote
npx supabase config diff
```

`--dry-run` only shows the list. Read it before the real command. `config diff` shows settings that differ
from `supabase/config.jsonc`. Look closely at **exposed schemas**: only `api` may be there.

Then check: the security page of the project shows no warning, and `api.health_v1` answers.

## Open listing on a hosted project

Also by a person, after the migrations. Selling and lending stay off, because their switches are separate.

1. Create the buckets from `supabase/config.jsonc`, 5 MB and only JPEG: `listing-photos` is public, `exchange-photos` is
   **private**. Also `resumes`, **private**, 5 MB, PDF and Word (DOCX).
2. Deploy the functions `listing-photos`, `listing-draft`, `exchange-photos`, `delete-account` and `applications`. Deploy the last two
   with `--no-verify-jwt`: the website calls them for a person who is not logged in. `delete-account` checks the code itself, and
   `applications` only takes an application.
3. Stripe, sandbox only: save the secrets `APP_ENV` (`staging`), `STRIPE_SECRET_KEY` (a restricted test key), `STRIPE_WEBHOOK_SECRET`
   and `STRIPE_THIN_WEBHOOK_SECRET`. Deploy `connect-session`, `earnings-check`, `payment`, `payment-check`, `handoff` and `stripe-page`, and with `--no-verify-jwt` the functions
   `stripe-webhook` and `stripe-thin-webhook`. At Stripe, make one event destination with **thin** events for the second one,
   and one normal endpoint for the first one. The events of each are in [messages.json](../../tools/stripe/messages.json). Both use the API version in `supabase/functions/_shared/stripe.ts`.
   **The worker:** save the secret `WORKER_SECRET` (`openssl rand -hex 32`) and the same value in Supabase Vault as
   `worker_secret`. Deploy `worker` with `--no-verify-jwt`. Switch on the extensions `pg_cron` and `pg_net`, then run this once,
   with the address of the project:

   ```sql
   select cron.schedule('worker', '* * * * *', $$
     select net.http_post(
       url := 'https://YOUR-PROJECT.supabase.co/functions/v1/worker',
       headers := jsonb_build_object('Authorization', 'Bearer ' ||
         (select decrypted_secret from vault.decrypted_secrets where name = 'worker_secret')),
       timeout_milliseconds := 40000)
   $$);
   ```

   **The reserve:** `insert into app.reserve_rule (floor_cents) values (...)`. While it is empty, no paid deal begins.

4. For AI only: make a key at the AI company, **set a monthly limit there first**, and save it as the secret
   `ANTHROPIC_API_KEY` of the functions. Never put it in the app or in Git.
5. Test 100 real photos on staging. Then switch on `ai_drafts` in `app.feature_flags`. While it is off, the app never mentions AI.
6. Look at the numbers in `app.limits`. They are proposals: 100 photos and 20 AI drafts for a student per day, 500 AI
   drafts for all students together, 30 offers per day, 48 hours to answer a swap offer, 7 days to meet, 15 minutes to wait
   for somebody, and 2 changes of an agreed plan, 30 new chats and 500 messages per day, 7 days for a review, 10 messages to our team per day,
   100 reports of all guests together, 3 reports that hide an item, and 48 hours to answer a report. The app says 48 hours, 15 minutes, "twice" and 7 days in its texts, so change
   both together.
7. Ask the campus police for the right phone number and save it in `app.campuses.police_phone`. While it is empty, the
   app shows only 911.
8. Fill `app.refused_words` with words that must never be in a message or a review, in lower case. The list is not in Git.

## Links to an item

`bartrinc.com/items/...` works as soon as the website knows the address and the public key of the database. To open the app instead of the
website, a person first decides the identity of the app (`ios.bundleIdentifier` and `android.package` in `app.json`). It can never change
after the first version in the stores. Then the website needs two small files that Apple and Google read, with the team number
of Apple and the fingerprint of the Android key. The path `/items/...` is already the same in the app and on the website.

## A new version of the app, or of a document

The app asks for both each time it opens.

- **A document changes:** add a migration with a new row in `app.policy_versions`: `published_at`, `valid_from`, and
  `changes` with at most 5 short points. Students see them, and agree or not, before they go on.
- **An old app must stop:** set `oldest` in `app.app_versions`, for example after a security problem. The screen "Please
  update BARTR" then covers the old app. Put the address of the store page into `store_url` first. Without it, the button
  opens our website.
- **Together:** the full text of a document is inside the app. So first release the app with the new text, then raise
  `oldest` and publish the row.

## Answering students, until the staff tool exists

Every report, question and request is in one table. A person opens the SQL editor of the database **every day**:

| What                                     | Command                                                                         |
| ---------------------------------------- | ------------------------------------------------------------------------------- |
| See everything that waits, urgent first  | `select * from app.cases_waiting();`                                            |
| Answer. The student reads the last text  | `select app.decide(1001, true, 'Thank you. We removed the item.');`             |
| Show an item again after a report        | `select app.show_item('the number of the item');`                               |
| Pause a student, with a reason they read | `select app.pause_student('maya.wears', 'You did not arrive at two meetups.');` |
| Open the account again                   | `select app.resume_student('maya.wears');`                                      |

**Money, every day until the staff tool exists.** The first two must be empty. The level should be `green`:

- `select * from app.ledger_problems();`
- `select * from app.jobs where state = 'needs_person';`
- `select * from app.reserve_status();`

Messages from the website start with `C-`. Answer them **by email**, to the address in the column `contact`; `app.decide` only closes
them. Requests for a new campus are in `app.campus_requests`. We promised one email to each address, and nothing else.

Private images (`I-…`) come first. The law gives us 48 hours to remove them.

## The website

`bartrinc.com` belongs to us and is managed at Squarespace. The website runs on Vercel, in the project
`bartr-web`. These records connect the two since December 31, 2026. Change only these. The email records (MX, TXT, DKIM) stay with Google.

| Record | Name  | Value                                 |
| ------ | ----- | ------------------------------------- |
| A      | `@`   | `216.198.79.1` and `64.29.17.1`       |
| CNAME  | `www` | `4317d9fe871f1623.vercel-dns-017.com` |

The forms need two public values in the Vercel project, for staging and production each from its own database project:
`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Without them, a form says that it was not sent and shows our
email address. Limits are in `app.limits`: 200 messages a day together, 5 for one address, 500 campus requests a day.

We use Vercel's free plan. Its terms allow only personal, non-commercial use, and it may use our content to train AI unless we
turn that off. So the company website needs the paid plan. The owner decides when.

## Not here yet

| Missing                 | What we do until then                                                      | Needed before                  |
| ----------------------- | -------------------------------------------------------------------------- | ------------------------------ |
| Email sending service   | Local emails open in the local inbox. Staging: 2 an hour, only to our team | Students outside the team join |
| Apple Developer account | The iPhone simulator, and card payments without Apple Pay                  | TestFlight, Apple Pay          |
