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

## The website

`bartrinc.com` belongs to us and is managed at Squarespace. The website runs on Vercel, in the project
`bartr-web`. These records connect the two since December 31, 2026. Change only these. The email records (MX, TXT, DKIM) stay with Google.

| Record | Name  | Value                                 |
| ------ | ----- | ------------------------------------- |
| A      | `@`   | `216.198.79.1` and `64.29.17.1`       |
| CNAME  | `www` | `4317d9fe871f1623.vercel-dns-017.com` |

We use Vercel's free plan. Its terms allow only personal, non-commercial use, and it may use our content to train AI unless we
turn that off. So the company website needs the paid plan. The owner decides when.

## Not here yet

| Missing                 | What we do until then                                                      | Needed before                  |
| ----------------------- | -------------------------------------------------------------------------- | ------------------------------ |
| Email sending service   | Local emails open in the local inbox. Staging: 2 an hour, only to our team | Students outside the team join |
| Apple Developer account | The iPhone simulator, and card payments without Apple Pay                  | TestFlight, Apple Pay          |
