# Core flows: onboarding and AI listing

The detailed plan for the two flows we design first. Screen IDs come from [design-plan.md](design-plan.md).

**Status:** proposal. The team approves it before anything is drawn. All text on screens is a first draft.

## Part 1. Onboarding

### Goal

A new student does **one useful thing in the first session**: publishes an item, saves an item or sends an
offer. Making an account is not success. It is only a step on the way.

**What we measure:** students who start joining, verify the email, and do one useful thing on the first
day. The team sets the target numbers after the first test with students.

### Two ways in

| The student…     | Path                                                                              |
| ---------------- | --------------------------------------------------------------------------------- |
| Wants to look    | A1, then C1 as a guest. Joining starts when they tap offer, save, message or list |
| Is ready to join | A1, A2, A3, A4, A5, A6                                                            |

After joining from an item, the student **returns to that item**. They do not start again at Home.

### What a guest can see

| Can see                                  | Cannot see                           |
| ---------------------------------------- | ------------------------------------ |
| Item photos, full price, size, condition | Owner's name, photo or profile       |
| Exchange types                           | Meetup places, chat, reviews         |
| How BARTR works, fees and safety         | Anything that shows where someone is |

The backend enforces this. Hiding it only on the screen is not enough.

### Step by step

| Screen               | Student sees                                                            | Why we ask                | If it goes wrong                                                                         |
| -------------------- | ----------------------------------------------------------------------- | ------------------------- | ---------------------------------------------------------------------------------------- |
| A1 Welcome           | "Trade clothes with students on your campus." Look around, or join      | Nothing asked             | No connection: G1                                                                        |
| A2 Age check         | "BARTR is for people 18 and older."                                     | Safety and store rules    | Under 18: "Not yet" screen, no account, nothing saved. No signal from the phone: we ask  |
| A3 School email      | One field. "We send a code. Other students never see your email."       | Proves they are students  | Not a school address: say which kind works. School not open yet: say so, do not blame    |
| A4 Enter code        | Six digits. The phone can fill it in. Resend after a short wait         | Proves the email is real  | Wrong, expired or too many tries, each with its own message. "Change email" always shows |
| A5 Your profile      | First name. Photo and sizes are optional. Terms and Guidelines          | Others know who they meet | Keep everything typed. Say which field needs help                                        |
| A6 What do you want? | Clear my closet, find something, borrow for an event. "Skip" also works | Chooses the first screen  | None. Skip opens Home                                                                    |

**The age signal:** a California law from January 1, 2027 has the app request the age group when it is
downloaded and launched. So the request happens at first launch, **also for guests**. A2 is the screen a
student sees when we need to ask or explain. Check how it looks on each phone when we build it.

### Say it early

Nobody should find out after the work is done. We say the same short sentence in five places:

1. **In the tour:** "If you want to earn money, Stripe, our payment partner, checks your details once. You need an SSN
   or an ITIN, and a US bank account. Buying, borrowing, swapping without cash and giving away do not need it."
2. **When joining (1.42)**: what needs no check, what needs only a card, and what needs a check by Stripe.
3. **When the student chooses "Sell" or "Lend" (B5)**, before the price: "One time. Often the check takes a few minutes, sometimes longer."
4. **On the draft:** "Saved. You can publish it when your earnings setup is done."
5. **In Profile:** the state of the three parts: student, payment, earnings. It says "Ready to earn", never "identity verified".

We never show a dollar limit, and we never ask for these details in our own screens.

### Where A6 leads

| Choice              | Next screen              | First useful action   |
| ------------------- | ------------------------ | --------------------- |
| Clear my closet     | B1                       | Publish an item       |
| Find something      | C1                       | Save or send an offer |
| Borrow for an event | C2 with borrow filter on | Request dates         |

### Ask later, not now

| We ask for                 | At this moment                                    | If the student says no                                                               |
| -------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Camera                     | First photo (B2)                                  | Choose photos from the library                                                       |
| AI permission              | Before the first AI draft (B1)                    | The normal form                                                                      |
| Notifications              | After the first offer (D5)                        | Deals tab shows a badge, important news by email                                     |
| Card                       | Checkout (D1)                                     | They can still swap, or ask for free items                                           |
| Earnings setup             | Before the first thing that can earn money (F5a)  | The draft stays. Buying, borrowing, giving away and swapping without cash still work |
| Date of birth, SSN or ITIN | Only Stripe asks, inside F5a. BARTR never sees it | The same                                                                             |

Each request first has one sentence from us with the reason. The phone's own question comes after it.

### The empty campus problem

On the first days there may be few items. An empty Home would end the visit.

- Home says the truth: "BARTR is new at your campus. Be one of the first to list."
- It shows one clear action: list an item.
- A search with no result offers to save the search and tell the student later.
- **Never** show fake items, fake students or fake numbers.

### We leave out

A long tour, a list of interests, contacts access, exact location, a birthday, a phone number, and a
question about gender.

## Part 2. AI listing

### Goal

From photos to a published item with little typing, and **nothing published that the student did not
check**.

### The path

1. **B1 AI permission.** First time only. "To fill in your listing, we send your photos to [AI company].
   You can also fill it in yourself." Two buttons of the same size: **Use AI** and **Fill in myself**. The
   choice can be changed in Settings.
2. **B2 Camera.** Front, back, tag. The tag has "No tag". A hint appears for dark or blurry photos, but
   the student can keep the photo. The phone removes hidden location data before the upload.
3. **B3 Working.** The photos stay on the screen and fields fill in one by one. "Fill in myself" is always
   there. The student can leave and come back to a saved draft.
4. **B4 Check details.** See the field rules below.
5. **B5 Ways to exchange.** Sell, swap, borrow, give away. Give away turns the price off.
6. **B6 Price and rules.** The student types the price. The screen shows what the buyer pays and what the
   seller receives, together. Lending adds the rental price (also $0), the item's value up to $100 and the longest time, up to 72 hours.
7. **B7 Preview.** Exactly what other students will see.
8. **B8 Published.** Share, or list another. The second item skips B1.

### Who fills in each field

| Field              | AI may suggest           | Student must do                   |
| ------------------ | ------------------------ | --------------------------------- |
| Title, type, color | Yes                      | Check                             |
| Brand              | Only if the tag shows it | Check. Empty if there is no tag   |
| Size               | Only if the tag shows it | Confirm every time                |
| Material           | Only if the tag shows it | Check                             |
| Description        | Yes, short               | Check                             |
| Condition          | **No**                   | Choose, and photograph any damage |
| Price              | **No**                   | Type it                           |
| Real or fake       | **No**                   | Promise that it is real           |

- A field AI is unsure about stays **empty** with "We could not read this". It never shows a guess.
- A field AI filled in has a small **"Check this"** mark with an icon and words. Editing or confirming it
  removes the mark.
- **Publish** stays available only when size, condition and price are done. The button says what is missing.

### When something goes wrong

| Problem                          | What the student sees                                                        |
| -------------------------------- | ---------------------------------------------------------------------------- |
| AI is slow                       | After a few seconds: "This is taking longer." Keep waiting or fill in myself |
| AI fails or the limit is reached | The normal form with the photos already in it. No red alarm                  |
| No connection                    | Draft saved on the phone. "We will continue when you are online"             |
| Photo is not clothing            | "We could not find clothing in this photo." New photo or fill in myself      |
| A person is in the photo         | A friendly tip to use a photo of only the item. No face check is made        |
| Prohibited item                  | Which rule, and a link to it. If we are wrong, ask for a review              |
| App closed in the middle         | Home shows "Finish your listing"                                             |

### Text inside a photo is not an instruction

A tag or a note in a photo could contain text that tries to control the AI. The backend uses the AI's
answer only as field values, checks each value against the allowed list or length, and never lets it
publish, set a price or change an account.

## How we know both flows work

Five students try the clickable version without help. They must be able to:

- say in their own words what BARTR is after A1
- join, and explain why we asked for a school email
- publish an item and **notice a wrong size** that we placed there on purpose
- find the normal form without being told
- say what the buyer pays and what the seller receives

If two students miss the same thing, we change the screen before we continue.

## Decisions for the team

1. **Guests can look around.** Recommended. The other choice is that only students see items, which is
   more private but asks for trust too early.
2. **First campus only, or several schools?** It decides which email addresses work in A3.
3. **"Skip" on A6.** Recommended.
4. **AI does not suggest a price.** Recommended for the first version. We have no sales data, so a
   suggestion would be a guess.
