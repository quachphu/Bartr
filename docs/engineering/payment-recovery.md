# When money goes wrong

What BARTR does when a hold, a transfer, a refund or a payout fails. The normal path is in [payments](payments.md).

**Three rules**

1. A buyer's refund never waits for the seller's money.
2. BARTR's costs and losses are paid with **company money**. Never with money that belongs to a student.
3. No money moves without a row in our ledger, and each failure has one owner and one next step.

## Each failure

| What fails                                    | What Stripe does                                                                            | What we do                                                                                            | What the student sees                                                                 |
| --------------------------------------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| **A new hold** for a loan                     | Refuses. The old hold stays until its end                                                   | Follow the [time table](borrowing-rules.md#time-and-the-card-hold). Decide before the end, or release | Borrower: "Your bank did not accept the new hold. Nothing was charged."               |
| **Taking the seller's part back**             | It can refuse when the seller's balance is too small                                        | Refund the buyer anyway. We ask only for what is ready. The rest is a debt, and we look each minute   | Seller: the amount, the reason, and how to object                                     |
| **The seller already withdrew**               | If we took it back, the seller's balance would be below zero, and **BARTR's** money blocked | So we do not take it. We write it down as a debt. New earnings pay it first                           | "Your next earnings cover $20.00 from the refund of March 3."                         |
| **BARTR's balance is too small for a refund** | The refund waits. After 45 days it fails                                                    | This must not happen: see the reserve. Staff get an alert and the company adds money the same day     | "Refund started." Never "Refund sent" before Stripe says so                           |
| **The refund cannot reach the card**          | The money returns to BARTR, sometimes after 30 days                                         | It stays the buyer's money. A person contacts the buyer for another way                               | "Your bank returned the refund. Please contact us so you receive it."                 |
| **A buyer disputes at the bank**              | Takes the amount and a fee from BARTR at once                                               | Send the scans, photos and messages. Take the seller's part back only when we accept or lose the case | Seller: "A payment is being checked by a bank. Your other earnings are not affected." |
| **A payout to the bank**                      | The money returns to the seller's Stripe balance                                            | Show the reason. Ask for another bank account                                                         | "Your bank returned the withdrawal. Your money is safe in your earnings."             |
| **Stripe does not answer**                    | Unknown                                                                                     | Ask again with the same key, so nothing happens twice. No handoff until we know                       | "We are checking your payment. Please wait before you hand over the item."            |

### The order for a refund

1. A person decides two amounts: the seller's part and our fee. The tax follows them. [DECIDE: when does our fee go back too?]
2. We refund the buyer, **whatever the seller still has**.
3. What is ready in the seller's balance is taken back at once, so nobody can withdraw it meanwhile.
4. What the seller does not have any more becomes a debt in the ledger.

How a person does it: [payments runbook](payments-runbook.md).

### While a bank decides

The bank takes the amount and a fee from BARTR at once. The seller loses nothing until the bank decided: only this payment waits.
When we win, it is free again. When we lose, the seller gives back at most the price of the item. BARTR pays the fees.
[DECIDE: does a seller who did nothing wrong pay for a lost dispute?]

### A seller's debt

- It is never larger than what this seller received for this deal.
- New earnings pay it first. The terms say this, and the app shows it before the next sale.
- The student can also pay it at once in the app.
- Stripe can take it from the student's bank account by itself. We switch this **off** at the start
  (`debit_negative_balances: false`), because a surprise can cost a student bank fees. We switch it on for one student only
  after a message and 7 days. [LAWYER]
- After 120 days a person decides to close it as a company loss.

## The company reserve

The reserve is company money that stays in BARTR's Stripe balance. Founders and company income pay it in.

**The smallest reserve** = a fixed floor + 5% of the money sent to sellers in the last 120 days + every open
report on money that was already sent + all debts of sellers.

120 days is the usual time in which a card payment can be disputed. We look at the 5% each month and compare it with real
losses. The amounts are in the private financial model.

| Level      | When                     | What happens                                                                               |
| ---------- | ------------------------ | ------------------------------------------------------------------------------------------ |
| **Green**  | At or above the smallest | Normal                                                                                     |
| **Yellow** | Below it                 | Staff get an alert. The company adds money within 3 days                                   |
| **Red**    | Below half               | New paid deals stop by themselves. Open deals finish. Refunds and withdrawals **continue** |

**The daily comparison.** Once a day we ask Stripe how much is in our balance and in the balance of each active seller, and compare it with
our ledger to the cent. A difference that is still there one hour later is shown to a person.

**The daily check.** Stripe balance − money that belongs to students − sales tax = company money. It must be at least the
reserve. If it is ever below zero, a student's money was used: all new payments stop, and the owner is called.

BARTR pays itself only from fees, and only the part above the reserve. Payouts of BARTR's own Stripe balance are `manual`,
so student money cannot go to BARTR's bank.

## Limits

They are numbers in the database, not in the app. Staff can lower them at once.

| Limit                            | New user       | After 3 completed exchanges |
| -------------------------------- | -------------- | --------------------------- |
| One sale or swap cash            | [DECIDE: $100] | [DECIDE: $200]              |
| A seller's paid deals in 30 days | [DECIDE: $300] | [DECIDE: $1,000]            |
| Value of a borrowed item         | $100           | $100                        |
| Active loans as a borrower       | 1              | [DECIDE: 1]                 |
| Items lent at the same time      | [DECIDE: 2]    | [DECIDE: 5]                 |

The app says the limit **before** a student writes a price, not after.

## The most BARTR can lose on one deal

| Case                                     | Company money at risk                                         |
| ---------------------------------------- | ------------------------------------------------------------- |
| A refund before the seller was paid      | Stripe's card fee                                             |
| A refund after the seller withdrew       | Stripe's card fee + the seller's part, until the debt is paid |
| A lost dispute after the seller withdrew | The same + Stripe's dispute fee                               |
| A damaged or missing borrowed item       | Nothing. BARTR does not promise to pay                        |

## Sources

- [Refunds when the balance is too small](https://docs.stripe.com/refunds)
- [Balances below zero and blocked money](https://docs.stripe.com/connect/account-balances)
- [Disputes on a platform](https://docs.stripe.com/connect/disputes)
