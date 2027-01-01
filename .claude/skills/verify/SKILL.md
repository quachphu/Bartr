---
name: verify
description: Prove that a BARTR change works like a student would see it. Use after building or changing a screen, a flow, a database function or a website page, and before saying it is done.
---

# Verify a BARTR change

Tests show that the code does what you wrote. This shows that a student can use it. Keep the proof: the
command with its result, and a screenshot.

## 1. Find what to check

- Screen: open `tools/design/figma-map.json` and find its number. Every button listed there must lead to the
  listed place, or be written down in `docs/design/feature-map.md` as not built yet.
- Then read the matching line of `docs/design/feature-map.md`: how to reach it, and what must be true.

## 2. Use it

| Change   | How                                                                                                     |
| -------- | ------------------------------------------------------------------------------------------------------- |
| Phone    | `npm run test:app`, then look at every picture: `PICTURES=<folder> npm run test:app`                     |
| Phone    | `npm run dev:backend`, then `npm run mobile`. Press every button on a simulator or a real phone         |
| Website  | `npm run build --workspace @bartr/web`, start it, and open it in Chrome at 1440 and 402 wide             |
| Database | `npm run test:db`. Try it as a guest, as another student, twice, and with two students at the same time |

For each screen look at: light, dark, largest text, Reduce Motion, no connection, and Back.

## 3. Compare with Figma

Put both pictures side by side. Check words, order, space, the main button at the bottom, and that nothing
is cut off or covered. Words in Figma win. If Figma is wrong, say so. Do not change one of them silently.

## 4. Report

Say what you pressed, what happened, and what you could not check. "Should work" is not a result.
If you found a mistake that a computer could have found, add the test or lint rule now.
