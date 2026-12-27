# BARTR

A clothing exchange app for college students. Students sell, swap, borrow or give away clothes and
hand them over in person on campus.

**Status:** the setup and the plans are done. The design comes next, so the app shows only a check
screen.

## Start

You need Node 24.3 or newer.

```bash
npm install
npm run mobile
npm run web
```

`npm run mobile` starts the phone app. Press `w` to open it in a browser, or scan the code with a
phone. `npm run web` starts the website at http://localhost:3000.

To build the iPhone app on a Mac you also need Xcode 26.4 or newer with an iOS simulator.

## Check your work

```bash
npm run check
```

This checks formatting, design skills, code rules, types and tests. GitHub runs the same checks on
every pull request.

## Where things are

| Folder                   | What it holds                                                |
| ------------------------ | ------------------------------------------------------------ |
| `apps/mobile`            | The phone app (Expo, React Native). All student activity.    |
| `apps/web`               | The website (Next.js). Company information only.             |
| `packages/design-tokens` | Colors, spacing and motion values shared by both, from Figma |
| `docs`                   | The plans listed below                                       |
| `.claude/skills`         | 28 design and testing skills for Claude Code                 |

## What to read

| Document                                             | What it answers                                 |
| ---------------------------------------------------- | ----------------------------------------------- |
| [Product brief](PRODUCT.md)                          | Who is BARTR for, and what must it never do?    |
| [Design plan](docs/design/design-plan.md)            | Which screens do we make, and in which order?   |
| [Core flows](docs/design/core-flows.md)              | How do onboarding and AI listing work?          |
| [Design workflow](docs/design/workflow.md)           | Which skill do we use at each step?             |
| [Architecture](docs/architecture.md)                 | Where does new code go?                         |
| [Safety and legal](docs/product/safety-and-legal.md) | Which risks do we handle, and when?             |
| [Policy drafts](docs/policies/README.md)             | What will the policies say? They are not final. |

## How we work

1. Start a new branch from the newest `main` for each piece of work.
2. Open a pull request. Merge it only when all checks pass.
3. After the merge, delete the branch and start the next one from `main`.
