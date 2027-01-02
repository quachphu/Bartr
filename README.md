# BARTR

A clothing exchange app for college students. Students sell, swap, borrow or give away clothes and
hand them over in person on campus.

**Status:** the plans, the design and the building tools are ready. The app shows only a check screen until
the first real screen is built.

## Start

You need Node 24.15 or newer, because older versions skip one of our package safety checks.

```bash
npm install
npm run mobile
npm run web
```

Copy each `.env.example` file to the name written inside it and fill it in. Those files stay on your
computer.

`npm run mobile` starts the phone app. Press `w` to open it in a browser, or scan the code with a
phone. `npm run web` starts the website at http://localhost:3000.

To build the iPhone app on a Mac you also need Xcode 26.4 or newer with an iOS simulator.

## Check your work

```bash
npm run check
```

This checks formatting, skills, private keys, code rules, types, the database and tests. GitHub runs the
same checks on every pull request, and more. [How we build](docs/engineering/how-we-build.md) lists all of
them.

## Where things are

| Folder                   | What it holds                                                |
| ------------------------ | ------------------------------------------------------------ |
| `apps/mobile`            | The phone app (Expo, React Native). All student activity.    |
| `apps/web`               | The website (Next.js). Company information only.             |
| `packages/content`       | Help and policy texts shared by both                         |
| `packages/design-tokens` | Colors, spacing and motion values shared by both, from Figma |
| `supabase`               | The backend: database changes, functions and their tests     |
| `tools`                  | Our own lint rules and safety checks                         |
| `docs`                   | The plans listed below                                       |
| `.claude/skills`         | 30 design, database and testing skills for Claude Code       |

## What to read

| Document                                                      | What it answers                                 |
| ------------------------------------------------------------- | ----------------------------------------------- |
| [Product brief](PRODUCT.md)                                   | Who is BARTR for, and what must it never do?    |
| [Design plan](docs/design/design-plan.md)                     | Which screens do we make, and in which order?   |
| [Core flows](docs/design/core-flows.md)                       | How do onboarding and AI listing work?          |
| [Design workflow](docs/design/workflow.md)                    | Which skill do we use at each step?             |
| [Architecture](docs/architecture.md)                          | Where does new code go?                         |
| [How we build](docs/engineering/how-we-build.md)              | Which steps, tools and checks do we use?        |
| [Database rules](docs/engineering/database-rules.md)          | How do we keep student data safe?               |
| [Payment plan](docs/engineering/payments.md)                  | How does money move?                            |
| [Borrowing rules](docs/engineering/borrowing-rules.md)        | How do we protect both students and BARTR?      |
| [Student accounts](docs/engineering/seller-accounts.md)       | Who may earn money, and when?                   |
| [When money goes wrong](docs/engineering/payment-recovery.md) | What if a refund or a hold fails?               |
| [UX checklist](docs/design/ux-checklist.md)                   | Is this screen finished?                        |
| [Environments](docs/engineering/environments.md)              | Where do we build, test and run BARTR?          |
| [Safety and legal](docs/product/safety-and-legal.md)          | Which risks do we handle, and when?             |
| [Policy drafts](docs/policies/README.md)                      | What will the policies say? They are not final. |

## How we work

1. Start a new branch from the newest `main` for each piece of work.
2. Open a pull request. Merge it only when all checks pass.
3. After the merge, delete the branch and start the next one from `main`.
