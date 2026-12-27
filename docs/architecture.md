# Architecture

## Main rules

1. **One repository, one language.** The app, the website and later the backend all use TypeScript.
2. **The phone app comes first.** Students do everything in the app. The website only explains BARTR.
3. **Business rules live in the backend.** The app shows information and sends requests. Prices,
   permissions and exchange steps are never decided on the phone.
4. **Figma is the source of the look.** Values move from Figma to `packages/design-tokens`, then to
   both apps. Do not type a color or spacing number into a screen.
5. **No secrets in the apps.** Every value that starts with `EXPO_PUBLIC_` or `NEXT_PUBLIC_` can be
   read by anyone.

## Where new code goes

| You are adding            | Put it in                                 |
| ------------------------- | ----------------------------------------- |
| A screen address (route)  | `apps/mobile/src/app`                     |
| A shared button or input  | `apps/mobile/src/components`              |
| One feature, such as chat | `apps/mobile/src/features/<feature-name>` |
| Colors and theme code     | `apps/mobile/src/theme`                   |
| A website page            | `apps/web/src/app`                        |
| A design value            | `packages/design-tokens/src`              |

Route files stay small: they read the address and show a component from `features`. A feature does not
import from another feature. If two need the same thing, move it to `components`.

Create a folder when it gets its first file. Tests for the app go in `apps/mobile/test`, because Expo
Router treats every file in `src/app` as a screen.

## Added later

| Folder            | When                                                             |
| ----------------- | ---------------------------------------------------------------- |
| `supabase/`       | First backend work: database changes, functions and their tests  |
| `packages/shared` | First time the apps and backend need the same types              |
| `apps/admin`      | First admin work. Separate from the website, with stricter login |

## Versions

Expo SDK 58 is the current stable release and decides the React and React Native versions. Add app
packages with `npx expo install <name>` inside `apps/mobile`, so the versions match. The website uses
the same React version on purpose; two versions in one repository cause errors.

ESLint stays on version 9 until the React and import plugins support 10.
