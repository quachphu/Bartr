# Product

<!-- impeccable:product-schema 1 -->

**Status:** draft. It is based on the documents in this repository. Lines marked **(check)** are
Claude's reading and need the team's approval.

## Platform

adaptive

## Users

- **Main user:** a verified college student, 18 or older, on one campus. They own clothes they no longer
  wear, or need something for a price a student can pay. **(check)**
- **Situation:** on a phone, between classes or at home, often with only a few minutes. **(check)**
- **Jobs:** clear a closet without much work, find something that fits, or borrow for one event.
- **Same person, both sides:** a student who lists today can buy, swap or borrow tomorrow.
- **Second audience:** the BARTR team, who review reports. Their tool is not part of the first milestone.

## Product Purpose

BARTR helps students exchange clothes with other students on their campus. They can sell, swap, borrow
or give away. They agree in the app and meet at a public place on campus.

**Success means:** a student finishes a first exchange, feels safe, and comes back. **(check)** The team
still has to choose the numbers that measure this.

## Positioning

- One item can be offered in four ways at the same time: sell, swap, borrow, give away.
- Everyone is a verified student, and exchanges happen in person on campus.
- The money moves only after both people confirm the handoff with a code.
- AI turns photos into a draft listing, and the student checks every field.

## Operating Context

- **Verified by:** school email. No ID card and no face scan.
- **Exchange:** offer, accept, plan the meetup, check the item, scan the code, rate.
- **Borrowing adds:** dates, a deposit, before and after photos, and a return.
- **Weak signal is normal** inside campus buildings. The app never shows a success that is not confirmed.

## Capabilities and Constraints

- 18 and older only. Never ask for a birthday.
- Every price shown includes all required fees.
- Permission comes before any photo goes to an AI company. The manual form always works.
- AI drafts listings only. It never answers questions about refunds, fees or safety.
- Never write "escrow". No text messages.
- The website explains BARTR. Trading happens in the app.
- **Undecided:** fee amounts, time limits, deposit rules, and which AI company reads the photos.

## Brand Commitments

- Name: BARTR.
- Voice: short, plain English that a student who is still learning English can follow. **(check)**
- It must not look like an official university service.
- Colors, type and logo are not chosen. The colors in `packages/design-tokens` are placeholders.

## Evidence on Hand

- Student interviews exist. The team keeps the recordings outside this repository.
- There are no users, reviews, ratings or sales numbers yet. Never invent them, and never invent quotes.
- Example people and items in the design are made up and must look like examples.

## Product Principles

1. **Useful before asking.** Show items first. Ask for each thing only when it is needed.
2. **No surprises with money.** One full price, and clear words about when money moves.
3. **AI helps, the student decides.** Uncertain fields stay empty instead of being guessed.
4. **Safe is the easy choice.** Public places, block, report and cancel are always close.
5. **Say what is true.** If something is not confirmed, saved or refunded yet, the screen says so.

## Accessibility & Inclusion

- Text contrast at least 4.5:1, tap areas at least 48, light and dark, and very large text.
- Color is never the only signal. Motion respects the phone's Reduce Motion setting.
- Clothing categories do not force a gender. Size and measurements come first. **(check)**
