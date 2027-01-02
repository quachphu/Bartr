# Architecture

## Main rules

1. **One repository, one language.** The app, the website and the backend all use TypeScript.
   Database changes use SQL.
2. **The phone app comes first.** Students do everything in the app. The website only explains BARTR.
3. **Business rules live in the backend.** The app shows information and sends requests. Prices,
   permissions and exchange steps are never decided on the phone.
4. **Figma is the source of the look.** Values move from Figma to `packages/design-tokens`, then to
   both apps. Do not type a color or spacing number into a screen.
5. **No secrets in the apps.** Every value that starts with `EXPO_PUBLIC_` or `NEXT_PUBLIC_` can be
   read by anyone.

## How the parts connect

```mermaid
flowchart LR
  phone[Phone app] -->|calls a function, such as feed_v1| api[api schema]
  web[Website] --> forms[Contact and job forms]
  forms --> api
  api --> app[(app schema: tables, ledger, jobs)]
  app -->|job| worker[Workers]
  worker --> stripe[Stripe]
  worker --> ai[Claude: listing drafts]
  worker --> push[Push and email]
  stripe -->|signed event| hook[stripe-webhook function]
  hook --> api
```

Why this shape, and where the first drawings differ: [system design review](engineering/design-review.md).
What could go wrong: [threat model](engineering/threat-model.md).

The parts below the `api` schema are one program with clear modules, on one Postgres database. Slow work
is saved as a **job** in the same step as the change, and a worker does it after. If Stripe or the AI is
down, the job waits and nothing is lost. All these functions exist in `supabase/functions`. None of them runs on a hosted project yet.

### One student, three separate states

```mermaid
flowchart LR
  student[Student verified<br/>school email, 18+] --> free[Buy, borrow, give away,<br/>swap without cash, drafts]
  card[Payment setup<br/>saved card] --> free
  student --> earn{Ready to earn?<br/>Stripe decides}
  earn -->|yes| money[Sell, lend,<br/>receive swap cash]
  earn -->|not yet| draft[The draft is saved]
  draft --> form[Stripe's form in the app]
  form --> earn
```

One database function, `app.earning_status`, answers the question, with the same rule for every student. A public listing, an accepted offer and the
handoff all ask it. Details: [student accounts](engineering/seller-accounts.md),
[payments](engineering/payments.md), [when money goes wrong](engineering/payment-recovery.md),
[borrowing](engineering/borrowing-rules.md).

**Switches.** Paid deals, borrowing and new sellers can each be turned off in the database without a new app. See
[build plan](engineering/build-plan.md#what-blocks-real-money).

**Backup, before the first real student:** the live database, a copy that can go back to any recent
minute, and a nightly encrypted copy at another company. We practice restoring it. A backup that was
never restored does not count.

## Where new code goes

| You are adding             | Put it in                                   |
| -------------------------- | ------------------------------------------- |
| A screen address (route)   | `apps/mobile/src/app`                       |
| A shared button or input   | `apps/mobile/src/components`                |
| One feature, such as chat  | `apps/mobile/src/features/<feature-name>`   |
| Colors and theme code      | `apps/mobile/src/theme`                     |
| A website page             | `apps/web/src/app`                          |
| A design value             | `packages/design-tokens/src`                |
| A help or policy text      | `packages/content/src`, for app and website |
| Code the phone needs once  | `apps/mobile/src/lib`                       |
| A database change          | `supabase/migrations`                       |
| A database test            | `supabase/tests/database`                   |
| Code that calls Stripe, AI | `supabase/functions/<name>`                 |
| A rule that stops mistakes | `tools/lint` or `tools/guards`              |

Route files stay small: they read the address and show a component from `features`. A feature does not
import from another feature. If two need the same thing, move it to `components`.

Create a folder when it gets its first file. Tests for the app go in `apps/mobile/test`, because Expo
Router treats every file in `src/app` as a screen.

## Added later

| Folder            | When                                                             |
| ----------------- | ---------------------------------------------------------------- |
| `packages/shared` | First time the apps and backend need the same types              |
| `apps/admin`      | First admin work. Separate from the website, with stricter login |

## Versions

Expo SDK 58 is the current stable release and decides the React and React Native versions. Add app
packages with `npx expo install <name>` inside `apps/mobile`, so the versions match. The website uses
the same React version on purpose; two versions in one repository cause errors.

ESLint stays on version 9 until the React and import plugins support 10.
