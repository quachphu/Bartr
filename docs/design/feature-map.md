# Feature map

What a student can do, how they get there, and what must be true. The numbers are Figma screens.
Every button of every screen is in `tools/design/figma-map.json`, and a test follows all of them.
`tools/design/built-screens.json` says which screens are in the app and why a button is left out. A test compares both.

**State:** _Built_ works in the app, tested in Chrome at phone size. Real phones: see [app check](app-check.md). _Part 1_ to _Part 10_ is the part of the [build plan](../engineering/build-plan.md) that builds it.

| The student wants to     | Starts at                     | Screens        | Must be true                                                                                                          | State                                                                               |
| ------------------------ | ----------------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Learn how BARTR works    | First opening                 | 0.01 to 0.21   | Shows only what is switched on. Back goes one step. No account needed                                                 | Built                                                                               |
| Look around as a guest   | End of the tour               | 2.11, 2.31     | Sees items, never names. Every locked action offers "Create an account"                                               | Built                                                                               |
| Create an account        | Tour, guest home              | 1.01 to 1.07   | 18 or older, a school email of an open campus, the code, name, username, terms                                        | Built                                                                               |
| Set preferences          | After joining, or the profile | 1.08 to 1.29   | Every step can be skipped. Nothing typed is lost                                                                      | Built, photo and notifications follow                                               |
| Log in again             | Welcome, end of the tour      | 1.30, 1.31     | Same answer for an email with and without an account                                                                  | Built                                                                               |
| Find an item             | Home, Search                  | 2.01 to 2.37   | Only items of the own campus. Blocked students are not shown                                                          | Built. Sorting by price and reviews follows                                         |
| List an item from photos | The List button               | 4.01 to 4.57   | Asks before a photo goes to the AI. The manual form always works. The student confirms each field                     | Built for sell, lend, swap and give away                                            |
| Swap                     | An item                       | 9.01 to 9.43   | Many students can offer, one of them gets the item. Both photograph, check and confirm                                | Built without cash. Cash follows with money                                         |
| Give away, ask for free  | An item                       | 12.01 to 12.39 | The giver chooses. The others get a polite message                                                                    | Built                                                                               |
| Plan a meetup            | An accepted offer             | 7.01 to 7.14   | Only public campus places. The other student must agree                                                               | Built, without a drawn campus map                                                   |
| Meet and confirm         | The exchange                  | 8.01 to 8.25   | The code works once, for these two students, for one minute                                                           | Built. The camera scan waits for a test on two real phones                          |
| Chat                     | An item or exchange           | 13.01 to 13.43 | Only the two students. A message that failed can be sent again                                                        | Built. No pictures in messages                                                      |
| Get help, report, block  | Every exchange and profile    | 17.01 to 17.45 | A block works both ways at once                                                                                       | Built. Our team answers in the database until the staff tool exists                 |
| Buy and sell             | An item                       | 5.01 to 6.18   | The total is shown first. The seller is ready to earn.                                                                | Built with refunds and bank disputes, switch `paid_deals`. Price suggestions follow |
| Earn and withdraw        | Profile, Payments             | 15.01 to 15.57 | Stripe decides who can earn. Costs are shown before the withdrawal                                                    | Built, switch `new_sellers`. A test on real phones is open                          |
| Borrow and lend          | An item                       | 10.01 to 11.34 | At most 72 hours, one loan for a new student. The card hold is confirmed at the pickup. A person decides about damage | Built, switch `borrowing`. A test on real phones is open                            |
| Change or delete my data | Settings                      | 16.01 to 16.51 | A copy, a correction and the deletion work without writing to us                                                      | Built. One open point: removing saved items                                         |
| Join early access        | Website                       | Website 05     | Google loads only after a tap                                                                                         | Built                                                                               |

## How to keep it true

- A pull request that finishes a row changes its state to _Built_ and adds a test that follows the path.
- After a change in Figma, export the map again and run `npm run test:tools`. It names every button that leads nowhere.
