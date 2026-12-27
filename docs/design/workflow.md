# How we design and build BARTR

This guide says what to do, in which order, and which skill to use. A **skill** is a set of
instructions Claude reads before a task. To use one, name it in your message or type `/` and its name.

## Before the first screen

> **Reminder: onboarding.** Design the onboarding (the first minutes in the app) carefully. Check that
> its screens are on the list before drawing anything. AI photo-to-listing, where a student takes a
> photo and AI fills in the listing, is also a core flow.

## The nine steps

Finish and approve each step before the next one. Changing a color in step 3 takes a minute. Changing
it after 40 screens takes days.

| #   | Step                                      | Main skills                                                  | Ready when                                              |
| --- | ----------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------- |
| 1   | **Brief.** Who, what, which screens       | `impeccable init`, `impeccable shape`                        | `PRODUCT.md` and the screen list are approved           |
| 2   | **Direction.** Three looks for one screen | `frontend-design`, `figma-generate-design`                   | You choose one look                                     |
| 3   | **Foundations.** Color, type, space       | `figma-generate-library`, `figma-designer`                   | Light and dark work, contrast passes                    |
| 4   | **Components.** Buttons, cards, inputs    | `figma-generate-library`, `apple-design`                     | Every component has all its states                      |
| 5   | **Screens.** One flow at a time           | `figma-generate-design`, `impeccable onboard`                | All states of each screen exist                         |
| 6   | **Prototype and motion.** Make it move    | `figma-add-prototyping`, `figma-use-motion`                  | A person can finish each flow without help              |
| 7   | **Review.** Find problems early           | `apple-design`, `impeccable critique`, `impeccable clarify`  | About five students tried it and big problems are fixed |
| 8   | **Code.** Build from Figma                | `figma-design-to-code`, `animate-expo`                       | The app matches Figma                                   |
| 9   | **Production check.** Try to break it     | `impeccable audit`, `impeccable harden`, `impeccable polish` | It passes on a real iPhone and a real Android phone     |

`figma-use` loads before every change in Figma. It holds the rules for editing the file safely.

## Screens to confirm in step 1

This is a starting list, not a decision.

1. **Onboarding:** welcome, school email check, profile, first value
2. **List an item:** camera, AI fills the details, student corrects, publish
3. **Find an item:** feed, search, filters, item page
4. **Make a deal:** buy, swap with optional cash, borrow with dates, ask for a free item
5. **Meet:** choose a campus place, QR code, confirm the handoff, return a borrowed item
6. **Talk and trust:** chat, ratings, report, block
7. **Account:** profile, payments, notifications, help, delete account

Each screen also needs: loading, empty, error, offline, dark mode and largest text size.

## What to ask Claude

Copy one, change the words in brackets, and send it.

- **Step 1:** "Use `impeccable init` to interview me and write PRODUCT.md. Then use `impeccable shape` to
  plan the onboarding. Don't draw yet."
- **Step 2:** "Use `frontend-design` to plan three different looks for the item page. Show me the plans
  first. After I agree, draw them side by side in the BARTR Figma file."
- **Step 3:** "Use `figma-generate-library`, tokens only. Create our colors, text styles and spacing in
  Figma with light and dark. Then copy the values to `packages/design-tokens`."
- **Step 4:** "Use `figma-generate-library` to build [Button] with every state. Check it with
  `apple-design`."
- **Step 5:** "Use `figma-generate-design` to draw the [list an item] flow with our components only.
  Include empty, loading, error and offline states."
- **Step 6:** "Use `figma-add-prototyping` to connect the [onboarding] flow so I can click through it."
- **Step 7:** "Review [frame link] with `apple-design` and `impeccable critique`. List the problems by
  importance. Don't change anything yet."
- **Step 8:** "Use `figma-design-to-code` to build [frame link] in the app with our tokens and components.
  Use `animate-expo` for motion."
- **Step 9:** "Use `impeccable audit` and `impeccable harden` on the [offer] flow. Then fix the serious
  problems."

## Rules for the Figma file

Figma says these make the biggest difference to the code an AI writes from a design.

- **Use variables**, not typed numbers. Raw colors (`gray/900`) sit below named colors
  (`color/text/primary`). Screens use only the named ones.
- **Use auto layout**, so a frame can stretch like a real phone screen.
- **Make a component** for anything used more than once.
- **Name layers** by purpose: `ItemCard`, not `Frame 1268`.
- **Add annotations** for behavior a picture cannot show.
- **Pages in the file:** Cover, Foundations, Components, one page per flow, Archive.
- **The two kits are for reference.** Reuse system parts such as the keyboard and status bar. BARTR's own
  look comes from our foundations.

## Motion rules

- **Ask first: how often will a student see it?** Something seen 100 times a day gets little or no motion.
  A finished swap can celebrate.
- **Every movement has a job:** show where something went, confirm a tap, or explain a change.
- **Under 300 ms** for normal interface motion. A press takes 100 to 150 ms.
- **Move and fade only** (`transform`, `opacity`). Animating width or height makes slow phones stutter.
- **Springs follow a finger.** Use one when a student drags or throws something.
- **Let the phone animate** its own tabs, sheets and page changes.
- **Support Reduce Motion** when you build the animation, not later.
- **Judge it in a release build on a slow phone.** Development builds look slower than the real app.

Figma Motion is good for planning and showing an animation. It exports code for websites, and it is
still a beta. For the phone app, take the timing and curves from Figma and rebuild the movement in
Reanimated, our animation library. A decorative animation can also be exported as a Lottie file.

## When two skills disagree

| Question             | Follow                                                  | Not                                              |
| -------------------- | ------------------------------------------------------- | ------------------------------------------------ |
| Phone motion         | `animate-expo`                                          | Curves and times in `figma-designer`             |
| Phone text sizes     | iOS text styles and Material type roles                 | Tailwind sizes in `figma-designer`               |
| Phone navigation     | `apple-design` on iOS, Material 3 on Android            | Website habits                                   |
| Smallest tap area    | 48, which is safe on both systems                       | 44                                               |
| Website details      | `baseline-ui`, but keep our tokens instead of Tailwind  | Using `baseline-ui` on the phone app             |
| Drawing from library | `figma-generate-design` from the Figma plugin (updated) | The copy in `.claude/skills`                     |
| Design documents     | `impeccable` writes `PRODUCT.md` and `DESIGN.md`        | Also running `create-design-md`                  |
| Finding the look     | `frontend-design` for ideas, then your choice           | Mixing its ideas with a second look from a skill |

## All 28 skills

**Use most of the time**

| Skill                   | What it does                                                         |
| ----------------------- | -------------------------------------------------------------------- |
| `impeccable`            | The main helper: plan, review and finish a design, with 24 commands  |
| `apple-design`          | Reviews screens against Apple's guidelines and calculates contrast   |
| `animate-expo`          | Motion and gestures for our exact app technology, with ready recipes |
| `figma-designer`        | Rules for tidy Figma work: spacing, color layers, states             |
| `figma-generate-design` | Builds full screens in Figma from components                         |
| `frontend-design`       | Helps the design look like BARTR and not like a typical AI page      |

**Explore and document:** `create-canvas` (compare ideas), `component-canvas` (see all components
together), `create-design-md`, `improve-ui` (finds differences from the design system and writes a plan)

**Website quality:** `baseline-ui`, `fixing-accessibility`, `fixing-metadata`,
`fixing-motion-performance`

**Website testing in Chrome:** `chrome-devtools`, `chrome-devtools-cli`, `a11y-debugging`,
`debug-optimize-lcp` (loading speed), `memory-leak-debugging`, `cookie-debugging`,
`inspect-in-devtools`, `troubleshooting`

**Show the product:** `device-frames` (store pictures), `photographing-software`, `filming-software`,
`session-reels` (check clips for private details)

**Find more help:** `ui-skills-root`, `claude-automation-recommender`

The official Figma skills come from the Figma plugin, which `.claude/settings.json` turns on.
`figma-add-prototyping` comes from the Figma connection itself. Sources and licences are in
`.claude/skills-lock.json`. The taste skills were left out on purpose.

## Limits to know

- **Figma education plan:** a Full seat can read up to 5,000 times a day. Creating images with Figma AI
  uses credits.
- **Code Connect** links a Figma component to its code. Figma's help page lists Professional and higher
  plans and does not name Education, so test it in step 4 before relying on it.
- **Chrome tools test the website,** not the phone app. Test the app in a simulator and on real phones.
- **AI review does not replace people.** Step 7 needs real students.

## Sources

Checked on December 27, 2026.

- Figma: [structure a file for better code](https://developers.figma.com/docs/figma-mcp-server/structure-figma-file/),
  [limits](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/),
  [skills](https://help.figma.com/hc/en-us/articles/39166810751895),
  [motion handoff](https://help.figma.com/hc/en-us/articles/41296356954263-Hand-off-animations-to-development),
  [motion principles](https://www.figma.com/blog/principles-in-motion/),
  [Lottie export](https://forum.figma.com/product-updates-3/motion-adds-custom-styles-audio-text-animations-and-lottie-export-58554)
- Material 3: [motion](https://m3.material.io/styles/motion/overview/how-it-works)
- Reanimated: [performance](https://docs.swmansion.com/react-native-reanimated/docs/guides/performance/)
- Expo: [versions](https://docs.expo.dev/versions/latest/), [monorepos](https://docs.expo.dev/guides/monorepos/)
- Claude Code: [skills](https://code.claude.com/docs/en/skills)
