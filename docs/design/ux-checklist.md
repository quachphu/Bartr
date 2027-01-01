# UX checklist

Every screen must pass this list, in Figma and in the app. "Passed" needs a look at the screen or a click through the path, not
only a feeling.

## One word for one thing

| We say                                          | We do not say                               | Because                                                         |
| ----------------------------------------------- | ------------------------------------------- | --------------------------------------------------------------- |
| **Earnings setup**                              | Verification, KYC, payout setup             | It is not an identity check by BARTR                            |
| **Ready to earn**                               | Verified, approved, identity confirmed      | Stripe only tells us that it can pay this account               |
| **Earnings**                                    | Balance, wallet                             | Students cannot spend it in the app                             |
| **Withdraw**                                    | Cash out, payout                            | One verb everywhere                                             |
| **Withdrawal cost**                             | Payout fee                                  | It says what it is                                              |
| **Rental price**                                | Borrow price, fee                           | The lender sets it and receives all of it                       |
| **Service fee**                                 | Buyer protection, protection fee, insurance | The fee of BARTR, on purchases and loans. Nothing is guaranteed |
| **Card hold**                                   | Deposit, charge                             | No money leaves the card                                        |
| **Return by**                                   | Due date, deadline                          | Clear, with day and time                                        |
| **Overdue**                                     | Late fee, penalty                           | There is no late fee                                            |
| **Accept and complete**, **Inspect later**      | Confirm, OK, skip                           | The two choices at the return                                   |
| **Lender**, **borrower**, **buyer**, **seller** | Owner, renter, customer                     | The same words in every message                                 |

"Buyer Protection" is only the name of the policy page. "Verified student" means only that the school email was
confirmed.

## The list

**Understand**

1. The title says where I am. One main button says what happens next.
2. One question on one screen. A short sentence explains why we ask.
3. Words that a new student knows. A hard word gets one line of explanation.
4. Every price shows who pays, who receives, and when. Nothing new appears at the end.

**Move**

5. Back goes exactly one step back. Nothing that was typed is lost. See [the rules for Back](#back-close-and-messages).
6. Every button and row that looks tappable works. Every path ends on a screen with a next step.
7. Closing Stripe's page, the camera or a payment page returns to a clear state.
8. A student who cannot do something sees what still works.

**When it is not perfect**

9. Loading: the shape of the page, and words after a few seconds.
10. Empty: what will be here, and one action.
11. Error: what happened, if money moved, and one way forward. No blame.
12. No connection, time over, other person canceled, item gone.
13. Pressed twice: only one offer, payment or report.

**Money and loans**

14. Before "Pay": the total, what is a charge and what is a card hold.
15. Before "Sell" and "Lend": the earnings setup, the SSN or ITIN, and the withdrawal cost.
16. "Refund started" is not "Refund sent". "Being checked" is not "Ready to earn".
17. The card hold shows its real end time. The hold never ends while the app still promises a normal report.
18. No promise that a lender is paid. No late fee. No extension.
19. The screen still makes sense when borrowing is switched off.

**For everybody**

20. Text contrast 4.5:1. Touch size at least 48. Color is never the only sign.
21. Large text, dark mode and a small phone: nothing is cut or covered.
22. VoiceOver and TalkBack read the button's action, not "button".

## Back, Close and messages

| Situation                                         | What the student uses | Where it goes                                                         |
| ------------------------------------------------- | --------------------- | --------------------------------------------------------------------- |
| Any normal screen                                 | Back (arrow)          | The screen before, exactly as it was                                  |
| Something was sent, paid, published or confirmed  | Close (X)             | Exchanges, Home or Payments. Not the form, so nothing is sent twice   |
| A dialog or a sheet                               | Close, or outside it  | The same screen below                                                 |
| The earnings setup, in the middle                 | Save and leave        | A question first, then the screen where the student started           |
| The other student answers, or Stripe has finished | A message at the top  | Only if the student selects it. **No screen changes by itself**       |
| Loading                                           | Nothing to select     | The only screens that move on alone. After a few seconds they say why |
| The app opens from a notification                 | Back                  | The list this item belongs to, never outside the app                  |

## Paths to walk, forward and back

| Without money                                 | With money                                           | Loans                                                   |
| --------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------- |
| Guest looks, then joins                       | Sell: draft, setup, publish, handoff, withdraw       | Lend: value, price $0 and above, publish                |
| Join, tour, profile                           | Buy: offer, pay, meet, scan, report                  | Borrow: times, pay, card hold at pickup                 |
| List with AI, and without it                  | Swap with cash, both sides                           | Return: accept and complete                             |
| Swap without cash                             | No SSN or ITIN                                       | Return: inspect later, no report                        |
| Give away                                     | Action needed, paused, not available                 | Return: inspect later, report, answer, decision, review |
| Chat, report, block                           | Card refused, refund, bank dispute                   | Overdue, comes back, new card hold works and fails      |
| Notifications, help, settings, delete account | Withdrawal returned by the bank, debt after a refund | Missing item, no decision in time                       |

## Result of the design check, December 31, 2026

This is a check of the Figma prototype, not of the app. "Links" means a script followed every connection. "By hand" means the
button was selected in the running prototype and the right screen opened.

| Check                                                     | How                                  | Result                                                           |
| --------------------------------------------------------- | ------------------------------------ | ---------------------------------------------------------------- |
| Every button has a target                                 | Links, 4,053 actions on 720 screens  | Pass. 0 broken                                                   |
| No dead end                                               | Links, all screens                   | Pass. Every screen has a way forward, Back or Close              |
| Every screen can be reached                               | Links, all screens                   | Pass. Special states are in the review list (18.13)              |
| Nothing overlaps or is cut off                            | Measured, all screens                | Pass. 0 found                                                    |
| Each screen has one number                                | All screens                          | Pass                                                             |
| Back                                                      | Links, 540 buttons. 4 by hand        | Fixed 6 that jumped to another place                             |
| No screen moves on alone                                  | Links                                | Fixed 9. Only 3 loading screens do it                            |
| What looks tappable works                                 | Buttons, rows, chips, arrows, photos | Fixed. 27 photos now open large                                  |
| Buy, swap, borrow, get a free item                        | By hand, from the item to the end    | Pass                                                             |
| Lend: the request, the handoff and the return             | By hand                              | Pass                                                             |
| Earnings setup to "Your listing is published"             | By hand, forward, back and leave     | Pass                                                             |
| Setup errors: code, number, photo, loading, no connection | Links. The ID photo by hand          | Pass                                                             |
| Words of this page                                        | A search in 10,274 texts             | Pass                                                             |
| Dark colors                                               | 26 main screens                      | Open. The other screens follow in code                           |
| Large text                                                | 5 main screens                       | Open. Test in the app                                            |
| Size of touch areas                                       | Measured                             | Open. Some are 28 to 40 high. In code each one needs at least 48 |
| Borrowing switched off                                    | Only 10.54 exists                    | Open. Lend, the filter and the tour page must be hidden too      |
| The Stripe form and its sign-in                           | Drawn by us, not the real form       | Open. [Phone test](../engineering/express-device-test.md)        |
| VoiceOver, TalkBack, real camera, real payment            | Not possible in Figma                | Open. Test in the app                                            |
| Students who did not build BARTR                          | Not done                             | Open. Ask five students to sell, borrow and withdraw             |

Repeat the whole table with the real app before launch. In the app, the link checks become automatic tests.
