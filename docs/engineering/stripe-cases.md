# Every Stripe case and what we do

What can happen with Stripe, what the student sees, and what BARTR does. The number is the screen in Figma. The rules
behind it are in [student accounts](seller-accounts.md), [payments](payments.md) and [when money goes wrong](payment-recovery.md).

Read on December 31, 2026. What is built and how we know it: [cases.json](../../tools/stripe/cases.json) names a test for each number, or says why there is none. An automatic check reads it. Times marked **[PROPOSAL]** need a decision by the team.

**Five rules for every case**

1. The student always sees what happened, if money moved, and one next step.
2. A saved draft, an accepted exchange and earned money are never lost because Stripe is slow.
3. "Ready to earn" comes only from Stripe's answer. Closing the form is not an answer.
4. What does not need earnings keeps working: buying, borrowing, giving away and swapping without cash.
5. We repeat Stripe's reason in simple words. We never guess a reason and never accuse the student.

## How long the check takes

| Source                                                                                                                                        | What Stripe says                                                     |
| --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| [Embedded onboarding](https://docs.stripe.com/connect/supported-embedded-components/account-onboarding)                                       | Checks some details while the student types, when possible           |
| [Checking a document](https://docs.stripe.com/connect/handling-api-verification)                                                              | "A few minutes to a few business days", depending on how clear it is |
| [Support: documents for identity and home address](https://support.stripe.com/questions/documents-for-identity-and-home-address-verification) | Up to 24 hours                                                       |
| [Support: status of my account](https://support.stripe.com/questions/what-is-the-verification-status-of-my-account)                           | 3 to 5 business days, and Stripe may ask for more                    |

Stripe promises no exact time. So the app says "Often a few minutes, sometimes longer", never "You are ready in 5 minutes".

### What we do while it takes time

| Time since the form was sent | The student sees                                                                          | BARTR does                                                                                      |
| ---------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| 0 to 10 minutes              | 15.16 "Stripe is checking your details". The draft is saved. "Go to Home"                 | Waits for Stripe's event. Reads the account once when the form closes                           |
| Until the next day           | 15.53. What already works, and that we send a message                                     | Reads the account every hour, because an event can be lost **[PROPOSAL]**                       |
| 1 to 5 business days         | 15.54. The date on which we ask Stripe                                                    | Reads the account every day                                                                     |
| After 5 business days        | 15.54. "We asked Stripe for you", and the date of the next message                        | A person opens a case at Stripe and answers the student within one business day **[PROPOSAL]**  |
| Stripe asks for something    | 15.29 or 15.30 at once, by push and email. The button opens **only the missing question** | The clock stops. It starts again when the student has answered                                  |
| Ready                        | 15.55 message, then 15.17. One tap publishes the draft                                    | Asks Stripe once more, live, before the draft is published. Never publishes without the student |
| Stripe says no               | 15.35. What still works, and how to contact us                                            | Keeps the draft. Money that was earned before stays the student's                               |

**Three ways to make the wait short**

1. Say it early: in the tour (0.21), when joining (1.42), and before the first listing (4.07). Nobody finds out at the end.
2. Ask for everything at once (`fields: 'eventually_due'`), so a second check is rare.
3. Offer the setup **before** the student needs it, from Profile and Payments. Then the check runs while they take photos.

We do not let a student sell while the check is running. The buyer would pay for something BARTR cannot pay out.

## Before and during the setup

| #   | What happens                           | The student sees                                                    | BARTR does                                                                           |
| --- | -------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| 1   | Wants to sell or lend, no setup yet    | 15.14 after "Publish". The draft is saved. "Do it later" works      | Creates the Stripe account only when the student selects "Begin"                     |
| 2   | Selects "Begin" twice                  | One form                                                            | One account per student: a unique row and the same idempotency key                   |
| 3   | The code does not arrive               | 15.43 "Send a new code", then 18.19                                 | Nothing. Stripe sends the code                                                       |
| 4   | The code is wrong                      | 15.44. The number can be changed                                    | Nothing                                                                              |
| 5   | Closes the sign-in window              | Back on 15.14. Nothing was sent                                     | Counts it, without personal details, to see where students stop                      |
| 6   | Leaves the form in the middle          | 15.52, then 15.20 "Not finished" in Payments                        | One reminder after a day, one after a week, then none **[PROPOSAL]**                 |
| 7   | The form does not load                 | 15.49 "Try again", "Do it later"                                    | Makes a new secret for the form. It is used once and never saved                     |
| 8   | No connection                          | 15.56. What Stripe already has is kept                              | Nothing                                                                              |
| 9   | The SSN or ITIN is not accepted        | 15.48. Check the number and the name                                | Never sees the number                                                                |
| 10  | The name is not the name at the bank   | 15.23                                                               | Opens this question only                                                             |
| 11  | Has no SSN and no ITIN                 | 15.28. What works without it, and the school's international office | No promise and no other way around it. The question is open at Stripe                |
| 12  | The bank account is not accepted       | 15.46 with the reason                                               | Never sees the full number                                                           |
| 13  | Stripe needs a photo of an ID          | 15.30, 15.50. It must be the real card, in color and not expired    | The photo goes to Stripe. We do not receive it                                       |
| 14  | The photo is not accepted              | 15.51 with Stripe's reason                                          | Shows `description` from Stripe, and our own words for codes we know                 |
| 15  | Two students use the same bank account | Nothing special                                                     | A staff alert. A person looks at it. Siblings are possible                           |
| 16  | The same person, two BARTR accounts    | The second account cannot begin                                     | One school email, one account. Stripe may also refuse                                |
| 17  | Younger than 18                        | 15.35                                                               | BARTR asks no birthday. If Stripe tells us, a person decides about the BARTR account |

## After the student is ready

| #   | What happens                                      | The student sees                                                       | BARTR does                                                                               |
| --- | ------------------------------------------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 18  | Stripe asks for something new                     | 15.19 or 15.29. Listings are hidden, not deleted                       | Accepted exchanges finish. New ones wait                                                 |
| 19  | Payouts or transfers stop                         | 15.31 "Paused"                                                         | No new deals. An open deal before the handoff is canceled, and the hold is released      |
| 20  | It stops **between** the handoff and the transfer | 15.33. The amount is safe and waits                                    | Keeps it in the ledger as the student's. Tries again on Stripe's event, not every minute |
| 21  | Stripe closes the account                         | 15.35                                                                  | A person decides with Stripe where the earned money goes. It never becomes BARTR's money |
| 22  | Changes the bank account                          | Stripe's own part, after Stripe's sign-in. An email to the old contact | No withdrawal for 72 hours after a change **[PROPOSAL]**                                 |
| 23  | Somebody else uses the account                    | 18.04                                                                  | Stops withdrawals at once. Ends all sessions. A person checks                            |
| 24  | Leaves the school or graduates                    | Can still withdraw                                                     | Earnings never depend on the school email                                                |
| 25  | Deletes the BARTR account with money inside       | "Please withdraw first", with the amount                               | Waits for open exchanges, reports and the money. Keeps what tax law needs                |

## Payments

| #   | What happens                                       | The student sees                                         | BARTR does                                                                                       |
| --- | -------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| 26  | The card is refused                                | 5.13. Nothing was charged. Use another card              | Keeps the accepted offer for a short time, then opens the item again                             |
| 27  | The bank wants a confirmation (3-D Secure)         | The bank's own window                                    | Waits for the event. Closing the window is "not paid"                                            |
| 28  | Pays twice                                         | One payment                                              | One payment per offer, with an idempotency key                                                   |
| 29  | The hold ends before the meeting                   | A new confirmation before the meeting                    | Reads `capture_before`. No meeting later than the hold                                           |
| 30  | The meeting does not happen                        | 15.02 "Nothing was charged"                              | Cancels the hold                                                                                 |
| 31  | The charge fails **after** the handoff was scanned | The handoff screen waits and says "Please keep the item" | Takes the money first, then shows "done" to both. Without an answer there is no handoff          |
| 32  | Sold, but the seller cannot withdraw yet           | 15.05 "Not ready yet", with the day                      | Card money arrives after 2 business days. See [payments](payments.md#when-the-seller-gets-money) |
| 33  | The transfer fails, our balance is too small       | 15.33                                                    | Uses `source_transaction`. Stripe does **not** try again by itself, so our worker does           |
| 34  | The price, the fee or the tax changed              | The new total before "Pay"                               | The backend decides the amount. The phone only shows it                                          |

## More cases from building it

| #   | What happens                                                                       | The student sees                                           | BARTR does                                                                      |
| --- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------- |
| 60  | The phone is closed while the buyer confirms                                       | "Your payment is confirmed", or the same payment again     | Asks Stripe when the page opens, and each hour. Never makes a second payment    |
| 61  | The seller cancels in the moment in which the buyer pays                           | "This exchange has ended". Nothing was charged             | Ends the payment that was just made                                             |
| 62  | The buyer does not confirm in time                                                 | Both read that the time is over. The item is free again    | Ends the exchange after 24 hours **[PROPOSAL]**, also when nobody opens the app |
| 63  | Somebody cancels while the money is taken                                          | "We are checking your payment"                             | Waits for Stripe's answer. This moment is short                                 |
| 64  | One student blocks the other, or feels unsafe                                      | The exchange has ended. Nothing was charged                | Ends the hold. Never says who did it                                            |
| 65  | Stripe took another amount than agreed                                             | "We are checking your payment"                             | Books nothing. A person looks                                                   |
| 66  | Stripe says "held" after the exchange was cancelled                                | Nothing was charged                                        | Ends the hold again                                                             |
| 67  | The buyer wants to meet first and pay later                                        | "Please confirm the payment first"                         | No plan without a hold, so nobody comes for nothing                             |
| 68  | An old version of the app finishes a sale                                          | "Please update the app"                                    | Refuses. A sale is done only when the money was taken                           |
| 69  | The hold looks like a payment in the bank's app                                    | Before confirming: "Your bank can show the amount at once" | Nothing. The bank decides how it looks                                          |
| 70  | A new Stripe account pays out by itself and may take money from the student's bank | Nothing                                                    | Sets both to our rules before any money is sent. Without that, no transfer      |
| 71  | Our server stops after the payout and before it took the cost                      | "On its way"                                               | Continues at the same step. Never a second payout                               |
| 72  | The withdrawal cost changed while the page was open                                | The new cost, before anything is sent                      | Withdraws only with the cost that the student saw                               |
| 73  | The bank returns the money some days after "paid"                                  | 15.32. The amount and the cost are back                    | Asks Stripe each day for 10 more days                                           |
| 74  | Somebody reports a problem in the report time                                      | 15.33 "Under review"                                       | Only this payment waits. Nobody learns that a student did not feel safe         |

## More about refunds and disputes

| #   | What happens                                                       | The student sees                              | BARTR does                                                                   |
| --- | ------------------------------------------------------------------ | --------------------------------------------- | ---------------------------------------------------------------------------- |
| 75  | The bank only asks a question and takes no money                   | Seller: 15.39                                 | A person answers. The payment waits. No money moves                          |
| 76  | The buyer asks us **and** the bank for the same money              | One refund                                    | While a bank decides, no refund. After a lost dispute, none at all           |
| 77  | The refund is decided while the seller's part is on its way        | Buyer: the refund starts now                  | Refunds at once. Takes the seller's part back in the minute after it arrived |
| 78  | Somebody makes a refund in Stripe's Dashboard                      | The bank shows it                             | Our books do not know it. A person must write it down                        |
| 79  | A seller owes something, and a bank checks another sale            | Both are shown                                | Uses only money that no bank can take back                                   |
| 80  | Our team selects the same refund twice                             | One refund                                    | Refuses the second one for 10 minutes, and always more than the price        |
| 81  | First a part was refunded, and then the bank gives everything back | The seller gives back the price, and not more | Pays the rest from company money                                             |
| 82  | Money moves in the same second as the daily comparison             | Nothing                                       | Looks again. A difference is real only when it is seen twice, one hour apart |

## Loans

The times and every late or damaged case are in [borrowing rules](borrowing-rules.md).

| #   | What happens                                                                       | The student sees                                                | BARTR does                                                                               |
| --- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 35  | The card hold is refused at the pickup                                             | 10.44. The item stays with the lender                           | No hold, no loan. The rental price is not charged                                        |
| 36  | The hold will end and a report is open                                             | 10.48 a new hold                                                | Never takes the full value only because the time ends                                    |
| 37  | The new hold is refused                                                            | The lender sees that no money is held                           | A person decides before the end, or the hold is released                                 |
| 38  | Damage is found after the hold ended                                               | 10.51, and how to object                                        | Charges the saved card only if Stripe and a lawyer allowed it, and a person decided      |
| 39  | Stripe does not allow holds for damage                                             | 10.54 "Borrowing is not available"                              | The switch `borrowing` stays off. Selling, swapping and giving away work                 |
| 83  | The card allows the hold and refuses the rental price                              | The payment sheet opens again, only for this amount             | No handoff. Another card can pay the price. The hold stays                               |
| 84  | The bank does not say when the hold ends, or it ends too early                     | "Please use another card"                                       | Releases it at once. No handoff without loan length + 90 hours                           |
| 85  | The borrower cancels at the last moment, after both are held                       | Nothing was charged                                             | Ends both at Stripe                                                                      |
| 86  | Nobody comes to the pickup                                                         | The loan has ended. Nothing was charged                         | Ends both the next day                                                                   |
| 87  | One student blocks the other while the item is away                                | The loan goes on                                                | Never ends a running loan. A person helps with the return                                |
| 88  | Both agree that a damage costs less                                                | Exactly this amount                                             | Takes this part of the hold once. The bank gives the rest back                           |
| 89  | The bank ends the hold in the moment of the decision                               | When the card will be charged, and how to object                | Plans a charge after 48 hours, with a message first                                      |
| 90  | The lost item is found after the full value was taken                              | The value goes back to the card                                 | A person lowers the decision. The lender's part is taken back                            |
| 91  | The saved card refuses the decided amount two times                                | Borrower: an open amount, and how to pay it                     | Does not try again. Nobody else pays the lender. No buying or borrowing until it is paid |
| 92  | The borrower pays the open amount in the moment in which our server tries the card | One payment                                                     | One PaymentIntent for all tries, so it can be paid only once                             |
| 93  | The bank asks a question when our server uses the saved card                       | A new hold: confirm it in the app. An amount: pay it in the app | Counts as "no". Nobody is there to answer                                                |
| 94  | The lender does not come to the return                                             | Not overdue                                                     | No missing item case. A person looks after 24 hours                                      |
| 95  | The switch `borrowing` is closed while an item is away                             | The loan goes on                                                | Refuses only new loans                                                                   |
| 96  | The account is deleted after a loan                                                | The account is gone                                             | Deletes the customer and the card at Stripe. Refused while something is open             |

## Withdrawals, refunds and disputes

| #   | What happens                                   | The student sees                                         | BARTR does                                                                                     |
| --- | ---------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| 40  | Withdraws for the first time                   | 15.08, 17.02. "The first withdrawal can take longer"     | Stripe says 7 to 14 days for the first payout of a new business. Ask if it is true for sellers |
| 41  | The amount is smaller than the withdrawal cost | 15.24. The button is off, with the reason                | Never lets a withdrawal go below zero                                                          |
| 42  | Withdraws twice                                | One withdrawal                                           | One open withdrawal at a time                                                                  |
| 43  | The bank returns it                            | 15.32 with the reason. The amount and the cost come back | Can take up to 5 more business days to learn. No new try before the bank account changed       |
| 44  | Nobody withdraws for months                    | 15.34 after 6 and 11 months                              | Stripe keeps US money for at most 2 years. A lawyer decides about unclaimed money              |
| 45  | Refund before the seller was paid              | Buyer: 15.37                                             | Refunds. Stripe keeps its card fee                                                             |
| 46  | Refund after the seller withdrew               | Seller: 15.36. New earnings pay it first                 | The buyer gets the money first, from company money                                             |
| 47  | The refund cannot reach the card               | 15.38                                                    | A person finds another way. It stays the buyer's money                                         |
| 48  | The buyer disputes at the bank                 | Seller: 15.39                                            | Sends scans, photos and messages before Stripe's date. Only this payment waits                 |
| 49  | Many disputes or stolen cards                  | Normal refusal, 5.13                                     | Low limits for new users, Stripe Radar, and `paid_deals` can be switched off at once           |

## When Stripe or our connection has a problem

| #   | What happens                                       | The student sees                                    | BARTR does                                                                                       |
| --- | -------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| 50  | Stripe does not answer                             | 18.02. "We are checking your payment"               | Asks again with the **same** key. No handoff until we know                                       |
| 51  | An event arrives twice, late or in the wrong order | Nothing                                             | Saves each event once. Reads the current state at Stripe, does not trust the order               |
| 52  | An event never arrives                             | Nothing                                             | The daily comparison finds it. For the setup, the reads above find it                            |
| 53  | An event has a wrong signature                     | Nothing                                             | Refuses it and counts it. Many of them: staff alert                                              |
| 54  | Stripe changes its API                             | Nothing                                             | The version is fixed. We change it on purpose, with the sandbox tests                            |
| 55  | A key leaks                                        | "Payments are not available for a moment"           | Switches off `paid_deals`, makes a new key, checks the log. Restricted keys limit the damage     |
| 56  | Stripe stops BARTR's own account                   | No new payments. Open exchanges get a message       | The owner calls Stripe. Swaps without cash and gifts continue                                    |
| 57  | Stripe does not approve our business model         | Selling stays off                                   | Launch with gifts and swaps without cash, or find another payment company                        |
| 58  | The company reserve is too small                   | No new paid deals. Refunds and withdrawals continue | See [the reserve](payment-recovery.md#the-company-reserve)                                       |
| 59  | Tax forms at the start of the year                 | 15.07                                               | BARTR files. Stripe delivers them in the Express Dashboard. A tax adviser confirms who needs one |

## Who acts

| Who            | What                                                                                                                |
| -------------- | ------------------------------------------------------------------------------------------------------------------- |
| The student    | Answers Stripe's questions. Chooses when to withdraw                                                                |
| The backend    | Everything with a clear rule. Never decides about damage, fraud or a closed account                                 |
| A BARTR person | Cases 15, 17, 21, 23, 38, 47 and 48, and every check after 5 business days. Needs a name before launch **[DECIDE]** |
| Stripe         | The check itself. BARTR cannot make it faster or change the answer                                                  |
| A lawyer       | Unclaimed money, damage charges, and the sentence that makes BARTR the agent of the seller                          |

## The order to build it

1. Finish the [phone test](express-device-test.md). Without it, cases 1 to 16 are only a design.
2. `earning_status` with its events, then the screens 15.14 to 15.57.
3. Holds and charges (26 to 34). Then transfers and withdrawals (40 to 44).
4. Refunds and disputes (45 to 49), the daily comparison and staff alerts (50 to 58).
5. Loans (35 to 39, 83 to 96), behind the switch, after Stripe's written answer.

Each case gets a test before its code. A case without a test is not done.
