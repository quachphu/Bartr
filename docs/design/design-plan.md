# Design plan

One Figma file serves two goals: the CECS 491B Milestone 1 submission, and the real app. We design the
real app and then check it against the course list. We do not make a separate school version.

`workflow.md` explains the method and the skills. This file says what we will make. `core-flows.md` plans
onboarding and AI listing in detail.

**Status:** proposal. The team approves the screen list and the look before anything is drawn.

## Course requirements and where we meet them

| The course asks for                                                              | Where it is                              | How we check it                                             |
| -------------------------------------------------------------------------------- | ---------------------------------------- | ----------------------------------------------------------- |
| Final DIA map: hierarchy, parts inside each screen, navigation, colored journeys | Page `03 Final DIA Map`                  | Every screen ID in the map exists in the prototype          |
| Design system: color, type, icons, grid, spacing                                 | Page `01 Design System Tokens`           | Contrast at least 4.5:1 for text, light and dark            |
| Components: buttons, inputs, modals, drawers and bars, cards, tables             | Page `02 Components`                     | Every component has all its states                          |
| Empty, input error, network failure and success states                           | Page `04 High-Fidelity Prototype`        | The states table below is complete                          |
| Clickable, with no dead ends                                                     | Page `04 High-Fidelity Prototype`        | A script lists screens with no way out, then a person tests |
| Clean file: named layers, auto layout, components                                | Whole file                               | A script lists unnamed layers and typed colors              |
| Report of 3 to 5 pages, with the map as an appendix                              | PDF, kept outside this public repository | Real quotes only, from the team's interviews                |
| Public link                                                                      | Figma share setting                      | Open it in a private browser window, signed out             |

**Two places that need extra care**

- **The map must show the parts inside each screen,** not only boxes with names. A map that shows only
  paths and conditions is not enough.
- **Network and system failure need their own full screens.** Errors in a form are not enough.

## Pages in the Figma file

| Page                         | Content                                                   |
| ---------------------------- | --------------------------------------------------------- |
| `00 Cover`                   | Name, team, how to read the file, status                  |
| `01 Design System Tokens`    | Color, type, space, grid, corners, shadows, icons, motion |
| `02 Components`              | Every reusable part with its states                       |
| `03 Final DIA Map`           | The map, legend and journeys                              |
| `04 High-Fidelity Prototype` | Every app screen, one section for each flow               |
| `05 Website`                 | Desktop and mobile website screens                        |
| `90 Explorations`            | The three looks we compared                               |

All app flows stay on one page, because Figma can connect only frames on the same page.

Before the public link is shared, the file must contain no real student names, emails or interview
recordings. Example people and photos are made up or used with permission.

## Navigation

Five tabs: **Home**, **Search**, **List** (center), **Deals**, **Profile**. Chat lives inside each deal and
item, with an inbox at the top of Deals. A student always knows which item a message is about.

## Screens

IDs are used in the map, the layer names and later the code. This is the full first version.

### A. Join

| ID  | Screen            | Main parts                                                                  |
| --- | ----------------- | --------------------------------------------------------------------------- |
| A1  | Welcome           | One sentence, example items, "Look around", "Join with school email"        |
| A2  | Age check         | Short reason, continue. Variant: "Not yet" for under 18                     |
| A3  | School email      | Email field, allowed school note, error for another email type              |
| A4  | Enter code        | Six digits, resend timer, wrong and expired code                            |
| A5  | Your profile      | First name, optional photo, sizes, accept Terms and Guidelines              |
| A6  | What do you want? | Clear my closet, find something, borrow for an event. Decides the next step |

**Onboarding rule:** students can look around before joining. We ask for each thing only when it is
needed: camera at the first photo, notifications after the first offer, the earnings setup before the first
sale or loan. There is no long tour. The goal is one useful action in the first session. Details are in
[core-flows.md](core-flows.md).

### B. List an item with AI

| ID  | Screen           | Main parts                                                                           |
| --- | ---------------- | ------------------------------------------------------------------------------------ |
| B1  | AI permission    | What is sent, to which company, "Use AI", "Fill in myself"                           |
| B2  | Camera           | Guide frame, front, back and tag steps, "No tag", photo library                      |
| B3  | Working          | Photos stay visible, fields appear, "Fill in myself" is always there                 |
| B4  | Check details    | AI fields with "Check this" marks, size, condition, damage photos                    |
| B5  | Ways to exchange | Sell, swap, borrow, give away. More than one can be on                               |
| B6  | Price and rules  | Price, what the buyer pays, what you receive, rental price, item value, longest time |
| B7  | Preview          | Exactly what others see, publish                                                     |
| B8  | Published        | Success, share, list another                                                         |

### C. Find

| ID  | Screen        | Main parts                                                                       |
| --- | ------------- | -------------------------------------------------------------------------------- |
| C1  | Home          | Campus, grid of item cards with full price and exchange types, saved             |
| C2  | Search        | Field, recent, results                                                           |
| C3  | Filters       | Drawer: size, type, price, condition, exchange type, number of results           |
| C4  | Item          | Photos, full price, size and measurements, condition, owner, protection, actions |
| C5  | Price details | Small sheet that explains what is inside the price                               |
| C6  | Saved         | Items, and a state for items that are gone                                       |
| C7  | Student       | First name, "Student" badge, rating, items, block and report                     |

### D. Make a deal

| ID  | Screen          | Main parts                                                                      |
| --- | --------------- | ------------------------------------------------------------------------------- |
| D1  | Buy: checkout   | Item, total, protection, Apple Pay, Google Pay or card                          |
| D2  | Swap: choose    | My items, optional cash from either side, both items side by side               |
| D3  | Borrow: dates   | Pick-up and return time, at most 72 hours. Rental price, service fee, card hold |
| D4  | Free: request   | Short message, pick-up times                                                    |
| D5  | Offer sent      | What happens next, when it expires, cancel                                      |
| D6  | Offer received  | Accept, decline, counter offer                                                  |
| D7  | Payment problem | What failed, nothing was charged twice, try another way                         |

### E. Meet and finish

| ID  | Screen          | Main parts                                                                                                       |
| --- | --------------- | ---------------------------------------------------------------------------------------------------------------- |
| E1  | Deals           | Inbox and list: needs you, active, finished                                                                      |
| E2  | Deal            | Timeline, item, person, next step, get help, cancel                                                              |
| E3  | Chat            | Item at the top, messages, safety note, block and report                                                         |
| E4  | Plan the meetup | Public campus places, times, share with a friend                                                                 |
| E5  | Show code       | QR code, time left, check the item first                                                                         |
| E6  | Scan code       | Camera, wrong code, expired code, "Not confirmed yet" without signal                                             |
| E7  | Handoff done    | Small celebration, what happens with the money                                                                   |
| E8  | Borrowed item   | Hours left, return plan, overdue, missing item                                                                   |
| E9  | Return          | Before and after photos, scan, "Accept and complete" or "Inspect later", report, answer, decision, new card hold |
| E10 | Rate            | Stars, short reasons, optional comment                                                                           |

### F. Trust, money and account

| ID  | Screen            | Main parts                                                                                                  |
| --- | ----------------- | ----------------------------------------------------------------------------------------------------------- |
| F1  | Report            | What, reason, photos, what happens next, report number                                                      |
| F2  | Block             | What the other person can and cannot see                                                                    |
| F3  | Problem with deal | Not as described, no-show, damaged, late. Photos, status                                                    |
| F4  | Profile           | My items, rating, items kept in use                                                                         |
| F5  | Earnings          | What waits and why, what is available, list of payments, withdraw                                           |
| F5a | Start to earn     | What you need, why, what works without it. Then Stripe's pages                                              |
| F5b | Withdraw          | Amount, cost, bank, on its way, completed                                                                   |
| F5c | Earnings setup    | One screen for each state: not finished, being checked, ready to earn, action needed, paused, not available |
| F5d | No SSN or ITIN    | What still works, who can help                                                                              |
| F5e | Bank said no      | Amount and fee are back, change the bank account                                                            |
| F5f | Payment waits     | A report is open, or the report time has not ended                                                          |
| F5g | Reminder          | Money that was not withdrawn                                                                                |
| F6  | Notifications     | List, and settings with promotions off                                                                      |
| F7  | Settings          | Account, AI permission, blocked people, policies, help                                                      |
| F8  | Delete account    | What is deleted, what stays, open deals first, confirm                                                      |
| F9  | Help              | Answers written by people, contact                                                                          |

### G. System screens

| ID  | Screen          | Main parts                                              |
| --- | --------------- | ------------------------------------------------------- |
| G1  | No connection   | What still works, try again                             |
| G2  | Service problem | Our fault, your work is saved, try again, report number |
| G3  | Update needed   | Why, update                                             |
| G4  | Account paused  | Reason, how to ask for a review                         |
| G5  | Please wait     | Too many tries, when to try again                       |

### W. Website

Home, early access, how it works, safety, fees, help, policies, delete my account, remove an intimate image, one
shared item, page not found. **Before launch** the main button is "Join early access". **After launch** it is "Get the app".
The early access form is a Google form. It opens inside our page only after a tap, because Google sets its own cookies. The website only explains BARTR. Students trade in the app.

The admin tool for reports is needed for launch, but it is not part of this milestone.

## States

| State       | Every screen that…    | Rule                                                        |
| ----------- | --------------------- | ----------------------------------------------------------- |
| Loading     | gets data             | Show the shape of the page, not an empty spinner            |
| Empty       | shows a list          | Say why, and give one next action                           |
| Input error | has a form            | Next to the field, says how to fix it, keeps what was typed |
| Offline     | needs a connection    | Keep old content visible and say it may be old              |
| Failure     | sends something       | Say if anything was saved or charged                        |
| Success     | finishes a task       | Say what happens next                                       |
| Not allowed | uses camera or alerts | Explain, give another way, link to phone settings           |
| Gone        | shows an item         | Sold or removed, show similar items                         |

We draw normal, error and empty states in light mode first. Dark mode comes from the variables. The main
screen of each flow is then checked in dark mode and with very large text.

## Journeys in the map

Each has a color, a number and a line style, so color is never the only signal.

1. **Join:** A1 to A6
2. **List with AI:** A6, B1 to B8
3. **Buy:** C1, C4, D1, D5, E2, E4, E6, E7, E10
4. **Swap:** C4, D2, D6, E4, E6, E7, E10
5. **Borrow and return:** C4, D3, D6, E4, E6, E8, E9, E10
6. **Give away:** C4, D4, D6, E4, E6, E7
7. **Get help:** E2, F3, F1

**Every screen in the map shows:** ID and name, the parts inside it, how you arrive, where you can go, and
its special states. Diamonds show decisions, such as "18 or older?" and "Is the photo clear?".

## Design system

- **Look:** compare three directions for the same item page, then choose one. No colors are fixed yet.
- **Color:** raw colors, then named roles such as `color/text/primary`. Success, warning and error always
  have an icon and words.
- **Type:** iOS and Material text roles that grow with the phone's text setting. Font files ship with
  the app.
- **Space and grid:** steps of 4 and 8, 16 at the sides, two columns of item cards, 48 smallest tap area.
- **Icons:** one set, one line thickness, with a text label in the tab bar.
- **Benchmark:** Material 3 for the structure of tokens and states, as the course suggests. iPhone
  navigation follows Apple's rules. We do not copy the look of either kit.

**Components:** button, icon button, text field, code field, search field, choice chip, switch, checkbox,
radio, date range, photo tile, item card, person row, message bubble, offer card, deal timeline, price
table, payment table, rating, badge, tab bar, top bar, website bar, filter drawer, bottom sheet, dialog,
short message (toast), banner, empty state, loading shape, QR panel.

## The feature we explain in the report

**List an item with AI** (A6, B1 to B8). It answers a problem people named in the interviews, it shows how AI
can be helpful and honest, and it uses many parts of the design system. The story follows one student
from a pile of clothes to a published item, including a wrong AI guess that the student corrects.

**Report outline:** what changed since the first prototype (1 page), why the system looks this way (1 page),
interview evidence and personas (1 page), competitors and the gap (half a page), feature story (1 page).
The map is the appendix. Quotes come word for word from the team's own recordings, without names.

## Order of work

| Stage | Work                                                          | You approve            |
| ----- | ------------------------------------------------------------- | ---------------------- |
| 1     | Product brief, screen list, onboarding plan, public link test | Screens and onboarding |
| 2     | Three looks for the item page (C4) and the AI check page (B4) | One look               |
| 3     | Tokens, then the first version of the DIA map                 | Colors, type and map   |
| 4     | Components with every state                                   | Component page         |
| 5     | Flows in this order: A, B, C, D, E, F, G, website             | Each flow              |
| 6     | Connect the prototype, add motion, check for dead ends        | Clickable app          |
| 7     | Five students try it. Fix the big problems. Update the map    | Final design           |
| 8     | Report, public link check, submit                             | Submission             |
| 9     | Build the app from Figma in the same order                    | Each pull request      |

If the course deadline is close, finish A, B, C, D1, D2, E, G and F1 first, then the rest. Stages 1 to 4 are
never skipped, because every later screen depends on them.

## Decisions for the team

1. **Full price on every card.** Recommended, because of the California rule.
2. **No boosts or membership in the first version.** Recommended. They need Apple's payment system and do not
   help the first students.
3. **All four ways to exchange in the prototype.** Recommended. The course grades complete flows, and
   borrowing is what makes BARTR different.
4. **AI listing as the feature in the report.** Recommended.
