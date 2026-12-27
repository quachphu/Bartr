# BARTR

A clothing exchange app for college students. Students sell, swap, borrow or give away clothes and
hand them over in person on campus.

**Status:** project setup. The design comes next, so the app shows only a check screen.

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

| Folder                   | What it holds                                                  |
| ------------------------ | -------------------------------------------------------------- |
| `apps/mobile`            | The phone app (Expo, React Native). All student activity.      |
| `apps/web`               | The website (Next.js). Company information only.               |
| `packages/design-tokens` | Colors, spacing and motion values shared by both, from Figma   |
| `docs`                   | [Architecture](docs/architecture.md) and [design workflow][dw] |
| `.claude/skills`         | 28 design and testing skills for Claude Code                   |

[dw]: docs/design/workflow.md
