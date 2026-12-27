# BARTR

Clothing exchange app for college students. Phone app first; the website only explains the company.
Read `docs/architecture.md` before adding files. Before design work, read `docs/design/design-plan.md`
(what we make), `docs/design/core-flows.md` (onboarding and AI listing) and `docs/design/workflow.md` (how). Safety rules: `docs/product/safety-and-legal.md`.

## Commands

- `npm run check`: formatting, skills, lint, types, tests. Run it before saying work is done.
- `npm run mobile`, `npm run web`: start the apps.
- `npm run build --workspace @bartr/mobile`: builds the iOS and Android bundles without Xcode.
- Add app packages with `npx expo install <name>` in `apps/mobile`, never plain `npm install`.

## Design rules

- Design order: brief, foundations, components, screens, prototype, code. Do not skip ahead.
- Onboarding and AI photo-to-listing are core flows. Design them first and check they are in scope.
- Use values from `packages/design-tokens`. Its current colors are placeholders, not the brand.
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
