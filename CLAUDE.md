# BARTR

Clothing exchange app for college students. Phone app first; the website only explains the company.

Read before you start:

- Adding files: `docs/architecture.md`
- Building anything: `docs/engineering/how-we-build.md`, `docs/engineering/threat-model.md`
- What a student can do, and what is built: `docs/design/feature-map.md`
- Screens: `docs/design/design-plan.md`, `docs/design/core-flows.md`, `docs/design/workflow.md`
- Local, staging, production: `docs/engineering/environments.md`
- Who may earn money, and Stripe Express: `docs/engineering/seller-accounts.md`
- Every Stripe case, and how long the check takes: `docs/engineering/stripe-cases.md`
- Failed payments, refunds, company reserve, limits: `docs/engineering/payment-recovery.md`
- Words and checks for every screen: `docs/design/ux-checklist.md`. Result for the app: `docs/design/app-check.md`
- Borrowing: `docs/engineering/borrowing-rules.md`
- Money: `docs/engineering/payments.md`. Safety: `docs/product/safety-and-legal.md`

Rules for the database, payments, phone app and website are in `.claude/rules` and load by themselves.

## Commands

- `npm run check`: everything below that needs no internet. Run it before saying work is done.
- `npm run test:db`: database tests. `npm run test:tools`: lint rules, guards and backend functions.
- `npm run test:app`: uses the phone app in Chrome, like a student. `npm run test:web`: opens the website in Chrome. `npm run test:stripe`: Stripe's test system.
- `npm run mobile`, `npm run web`: start the apps. `npm run dev:backend`: a practice backend without Docker.
- `npm run build --workspace @bartr/mobile`: builds the iOS and Android bundles without Xcode.
- Add app packages with `npx expo install <name>` in `apps/mobile`, never plain `npm install`.

## How to work

- Write the test first and see it fail for the right reason. Then write the smallest code that passes.
- Show proof with the `verify` skill: the command, its result, a screenshot. Never say "should work".
- If a check blocks you, fix the cause. Do not weaken the check, skip the test or turn off the rule.
- The same mistake twice becomes a lint rule, a database check or a test. Do not only add a sentence here.
- One pull request does one thing. Never push to `main`. A person merges.
- The hosted Supabase project and live Stripe are changed by a person, not by Claude.
- Business rules that are not decided (fees, limits, answer times) are questions. Do not invent them.

## Design rules

- Build a screen only when its Figma frame exists. Order: brief, foundations, components, screens, code.
- Onboarding and AI photo-to-listing are core flows.
- Use values from `packages/design-tokens`. They are copied from Figma. Change Figma first.
- Every screen needs light, dark, large text, empty, loading, error and offline states.
- Touch targets are at least 48. Text contrast is at least 4.5:1.

## Product rules

- 18 and older only. Never ask for a birthday, a face scan or an ID card.
- Every price shown includes all required fees.
- Ask permission before a photo goes to an AI company. The manual form always works.
- AI only drafts listings. It never answers questions about refunds, fees or safety.
- Never write "escrow". No text messages. Fonts are bundled, never loaded from another server.

## When skills disagree

1. Phone app: `apple-design` on iOS and Material 3 on Android decide structure and navigation.
2. Phone motion: `animate-expo` wins over every other skill. Use Reanimated, never CSS or motion.dev.
3. `figma-designer` guides Figma layout, but do not use its Tailwind type sizes for the phone app.
4. `baseline-ui`, `fixing-*` and the Chrome skills are for the website only.
5. Use the Figma plugin's `figma-generate-design` instead of the older copy in this repository.
6. `impeccable` owns `PRODUCT.md` and `DESIGN.md`. Do not also run `create-design-md`.

## Safety

- This repository is public. Never commit keys, student data, private links or business plans.
- Do not install the taste skills (`Leonxlnx/taste-skill` or any skill named taste).
- Do not publish Apple's guideline text. `.gitignore` keeps it on the computer.
- `session-reels` reads past Claude sessions. Check every clip for private details before sharing.
- Change the Figma file only when asked, and look at what is there first.
