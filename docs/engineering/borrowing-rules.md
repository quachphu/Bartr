# Borrowing rules

The rules for the first version. The owner set them on December 31, 2026. A lawyer and Stripe must confirm them
before a real loan. The text for students is in the [policy draft](../policies/borrowing.md).

Borrowing is behind a **feature flag**. The other ways to exchange can start without it. See
[build plan](build-plan.md#what-blocks-real-money).

## The rules

| Rule                  | Decision                                                                                         |
| --------------------- | ------------------------------------------------------------------------------------------------ |
| Length                | At most **72 hours**. No extension                                                               |
| Item value            | At most **$100**. Both students see it before the request                                        |
| Rental price          | The lender sets it. $0 is allowed. The lender receives all of it, before a shown withdrawal cost |
| Service fee           | One fixed BARTR fee on its own line. The amount is still being evaluated                         |
| Late fee              | **None**                                                                                         |
| Who can lend          | Only a student who is [ready to earn](seller-accounts.md). There is no other way for now         |
| How many at once      | A new user can have **one** active loan as a borrower                                            |
| Card hold             | The item's value, never more. The borrower confirms it in the app **at the pickup**              |
| No hold               | No handoff                                                                                       |
| Photos                | Both students, at the pickup and at the return                                                   |
| Inspection            | **48 hours** after the return, only when the lender chooses "Inspect later"                      |
| Borrower's answer     | **24 hours**, before anything is taken                                                           |
| Our decision          | We **aim** for 12 hours. It is a target, not a promise                                           |
| The most someone pays | The agreed value. Only an amount that a person decided                                           |
| Guarantee             | **None.** BARTR is not insurance, and does not pay in place of a borrower                        |

A **new user** has fewer than 3 completed exchanges. [DECIDE: the number]

### How the database counts days

Calendar and clock must give the same answer for both students, so the database decides:

- The lender chooses 24, 48 or 72 hours. This is **1, 2 or 3 calendar days**, and the first and the last day count.
- The pickup is on the first day. The item comes back until **6:00 PM** campus time on the last day **[PROPOSAL]**. So a loan is never
  longer than 72 hours, and nobody meets at night.
- The first day is tomorrow at the earliest, and at most 60 days ahead **[PROPOSAL]**.
- After each loan, **2 days stay free** for the inspection. Otherwise the next borrower waits for an item with an open report **[PROPOSAL]**.
- Another student can borrow the item on other days, also while it is lent.
- The loan ends when nobody picks the item up on the first day. Nothing is charged.

## The return: two clear choices

After both scan the return code, the lender chooses:

|                   | **Accept and complete**                        | **Inspect later**                                             |
| ----------------- | ---------------------------------------------- | ------------------------------------------------------------- |
| When to use it    | The item is fine                               | The lender wants to look at home                              |
| Card hold         | Released now                                   | **Stays** until the inspection ends                           |
| Damage report     | Not possible after this. The app says it first | Possible for 48 hours                                         |
| Rental price      | Sent to the lender now                         | Sent when the inspection ends                                 |
| The borrower sees | "Done. Your card hold is released."            | "Your card hold stays until Thursday, 3:00 PM at the latest." |

- No choice means "Inspect later". It is safer for both, because nothing is lost.
- The lender can press "Accept and complete" at any time during the 48 hours.
- 48 hours without a report: the loan completes by itself and the hold is released.

The app never releases the hold and still promises a normal damage report.

```mermaid
stateDiagram-v2
  [*] --> Borrowed: both scan, hold confirmed
  Borrowed --> Completed: returned, accept and complete
  Borrowed --> Inspecting: returned, inspect later
  Inspecting --> Completed: accepted, or 48 hours without a report
  Inspecting --> Reported: lender reports damage
  Borrowed --> Overdue: return time passed
  Overdue --> Completed: returned, accept and complete
  Overdue --> Inspecting: returned, inspect later
  Overdue --> Missing: 24 hours overdue
  Missing --> Inspecting: item comes back
  Reported --> Deciding: borrower answered, or 24 hours passed
  Missing --> Deciding: borrower answered, or 24 hours passed
  Deciding --> Completed: a person decided
```

## Time and the card hold

`capture_before` is the exact time when Stripe ends this hold. We read it after **every** new hold and save it.
No rule uses "7 days". If our servers stop, the hold simply ends and nobody is charged.

**At the pickup.** The hold must cover the loan, 48 hours to inspect, 24 hours to answer, our 12 hour target and
6 hours of safety. That is the **loan length + 90 hours**. For 72 hours it is 162 hours, and a normal online hold
lasts 168. If `capture_before` is earlier, there is no handoff. The app offers a shorter loan or another card.

**When a case is still open**, counted back from `capture_before`:

| Time left | What happens                                                                                       |
| --------- | -------------------------------------------------------------------------------------------------- |
| 36 hours  | We ask the borrower to confirm a new hold in the app                                               |
| 24 hours  | No answer: our server tries the saved card once. The borrower agreed to this at the pickup         |
| 12 hours  | No new hold: the case goes to the top of the staff list                                            |
| 6 hours   | Last moment. Take **only** an amount that a person already decided. Otherwise **release the hold** |

- A new hold works: we release the old one at once. Both are visible in the app for a short time.
- A new hold is refused: the old hold stays until its own end. We tested this in the sandbox.
- We try one new hold for each case, not more.
- **The full value is never taken because the time is ending.** No job in our code can do it. A person's decision
  with an amount is required.
- A hold can be used once. After we take a part, the rest is released.

## Late return

There is no late fee and no extension. The return time does not move, also when both agree on a new meeting.

| Hours after the return time | What happens                                                                               |
| --------------------------- | ------------------------------------------------------------------------------------------ |
| −24 and −2                  | Reminders                                                                                  |
| 0                           | Overdue. Both get a message. The borrower cannot start another loan                        |
| 0 to 24                     | The students meet and return it. The app shows the chat, places and the same return code   |
| **24**                      | A **missing item** case opens by itself. Staff see it. The borrower has 24 hours to answer |
| 48                          | We look at the photos, both scans and the messages. Our target is 12 hours                 |

For a 72 hour loan the decision time starts at hour 120, and the hold ends at hour 168. So 48 hours are left. The old plan
waited 3 days and left nothing.

**A late item comes back.** The lender has the same two choices. If less than 90 hours of the hold are left, the
borrower is standing there and confirms a new hold on the spot. If that does not work, the app tells the lender
**until when the card hold covers a report**. The 48 hours to report stay the same.

**The lender does not come to the return.** The borrower taps "I am here" and takes photos. The loan is not
overdue, and no missing item case opens.

- The photos and "I am here" before the return time count. The next meeting that both agree on gives a new time to be overdue, never a new
  end of the card hold **[PROPOSAL]**.
- After 24 hours without a new plan, a person of our team looks at it.

## Missing item

A person decides. No answer from the borrower is a sign, not a proof.

| The evidence shows                           | Decision                                                                    |
| -------------------------------------------- | --------------------------------------------------------------------------- |
| The borrower says it is lost                 | Take the agreed value, or less if both agree on less                        |
| No answer, and the pickup is proven          | A person may decide an amount up to the agreed value, and writes the reason |
| The students do not agree, and it is unclear | Take nothing. Release the hold. Both accounts are reviewed                  |

After the full value was taken, the item belongs to the borrower. If it comes back within 7 days and both agree, we
refund the amount. [LAWYER]

## When we cannot decide in time

1. The hold ends or is released. Both students are told the same day.
2. The case stays open. We do not say that the lender will be paid.
3. A person decides later. We may then charge the saved card for **exactly** that amount, after a message that names the
   amount, the reason and how to object. The borrower has 48 hours for this. A question stops the charge until a second person answered.
4. The card refuses: one more try after 3 days. Then the amount is an open debt, and the borrower cannot borrow or buy.
5. BARTR does not pay it, does not use another student's money, and does not use a collection company.

Our team can lower an amount at any time, for example when a lost item was found. The difference goes back to the card.

Each student can ask for **one** more review within 3 days. An amount for damage is sent to the lender only after
that time.

## What big companies do

| Topic      | Pickle (clothes, US)                                             | By Rotation (clothes, UK and US)            | Fat Llama (all items)                  |
| ---------- | ---------------------------------------------------------------- | ------------------------------------------- | -------------------------------------- |
| Late       | Rental price ÷ 7 for each day, for up to 7 days                  | At most the daily price + 25% for each day  | A fee for each extra day               |
| Damage     | Reported within 48 hours, with photos from before                | Reported in a fixed time, with photos       | A person handles the case              |
| Lost       | Investigated after 7 late days. Then the replacement value       | Late fees never above the replacement value | Full replacement cost                  |
| Value      | The resale value today, not the price when new. Proof above $500 | The checked replacement value               | Replacement or original, the lower one |
| Pays owner | Yes, with its own protection program and limits                  | Case by case                                | Yes, with a guarantee                  |

They can wait longer because they have a protection program and their own money for it. We do not. So we
keep loans short, values low, and say it clearly.

## The saved card

- Stripe keeps the card. We save only its number at Stripe, never digits or a name.
- The borrower agrees to it in the same step as the card hold. Without this yes there is no hold, and no handoff.
- We forget it as soon as the loan ends with nothing open. Deleting the account deletes the customer at Stripe too.
- It is used for three things only: the rental price at the pickup, **one** new hold, and **one** decided amount with at most two tries.

## Before the first real loan

- **Stripe** confirms in writing that we may use a card hold, a new hold and a later charge for damage and loss. It
  also names the right business category for clothing rental.
- **A lawyer** checks the consent text, the value limit, and that there is no guarantee. Without a late fee, California's
  rule on fixed penalties ([Civil Code 1671(d)](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CIV&sectionNum=1671.))
  matters less.

## Sources

- [How long a hold lasts](https://docs.stripe.com/payments/place-a-hold-on-a-payment-method)
- [Charges without the customer](https://docs.stripe.com/payments/cits-and-mits)
- [Pickle: lending](https://help.shoponpickle.com/en/articles/7915522-pickle-owner-overview) and
  [late items](https://help.shoponpickle.com/en/articles/11519113-items-returned-late-owners)
- [By Rotation: late fees](https://faq.byrotation.com/hc/en-gb/articles/10963750745501-How-do-late-fee-charges-work)
- [Fat Llama: owner guarantee](https://fatllama.crisp.help/en/article/what-is-the-owner-guarantee-172gje2)
