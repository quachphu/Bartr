# Payments runbook

What a person of the team does when money needs a person. Everything here is for the sandbox until Stripe approved BARTR's business.
The commands are for the SQL editor of Supabase. The staff tool will replace them later.

**Before you begin:** one person decides, a second person reads the numbers. Write the reason in simple words: both students read it.

## Each day

```sql
select * from app.needs_person();
```

Empty is good. Each line has its own answer:

| `what`            | What happened                                 | What you do                                                                          |
| ----------------- | --------------------------------------------- | ------------------------------------------------------------------------------------ |
| `dispute`         | A bank asks why the buyer should pay          | Answer before `until`: see below                                                     |
| `refund_returned` | The card of the buyer does not exist any more | Find another way with the buyer: see below                                           |
| `refund_slow`     | A refund was not sent for 3 days              | Look at it in Stripe. Usually our balance is too small: the company adds money today |
| `difference`      | Our ledger and Stripe do not say the same     | Find the movement in Stripe that the ledger does not have: see below                 |
| `job`             | Work failed 10 times                          | Read the word at the end. Fix the cause, then start it again: see below              |
| `ledger`          | The ledger does not add up                    | Switch off `paid_deals` and call the engineer. Never repair it by hand               |
| `reserve`         | The company reserve is yellow or red          | The company adds money within 3 days, at red today                                   |
| `old_debt`        | A seller owes something for 120 days          | Decide to close it: see below                                                        |
| `old_money`       | Earnings wait for more than 18 months         | Contact the student. Ask the lawyer: Stripe keeps money for at most 2 years          |

## Give money back to a buyer

1. Read the report: `select * from app.cases_waiting();`. The number of the exchange is the number after `D-`.
2. Decide two amounts in cents: the seller's part, and our fee. The tax follows by itself.
3. Start the refund. Do this **before** you close the report, so the seller's part is not sent meanwhile.

```sql
select app.refund(1042, 2500, 350, 'The lining was torn.');
```

4. Close the report with its own number: `select app.decide(17, true, 'We refunded the price because the lining was torn.');`.

| Answer              | Meaning                                                                   |
| ------------------- | ------------------------------------------------------------------------- |
| `nothing_to_refund` | No money was taken. Cancel the exchange instead: the hold ends            |
| `refund_too_large`  | More than what is left of the price or of our fee                         |
| `refund_just_made`  | A refund of the last 10 minutes exists. Look at `app.refunds`             |
| `dispute_open`      | A bank has this money already, or gave it back. Never pay the buyer twice |

**Never make a refund in Stripe's Dashboard.** Our ledger would not know it, and the seller would keep the money.
If it happened, the line `job ... refund_unknown` shows it. The engineer writes it down.

## The bank of the buyer returned a refund

The money is with us and stays the buyer's. Look in Stripe first: did the buyer also open a dispute? Then the bank pays, and we do not.

Otherwise ask the buyer through "Contact our team" how we can pay. Never ask for card or bank numbers in a message. After the company paid
from its own bank account:

```sql
select app.refund_settled('the id of the refund');
```

## Decide about a borrowed item

Borrowing is switched off. This is for the sandbox until Stripe and a lawyer agreed.

1. Look at `select * from app.needs_person();`. A loan is on the list with one of these words:

| `what`               | What happened                                                       | How much time                                   |
| -------------------- | ------------------------------------------------------------------- | ----------------------------------------------- |
| `loan_decision`      | A report or a missing item, and the borrower answered or was silent | We aim for 12 hours                             |
| `loan_decision_now`  | The card hold ends in less than 12 hours                            | Before `until`. After that the hold is released |
| `loan_review`        | One of the students asked for a second look                         | A **second** person decides                     |
| `loan_lender_absent` | The lender did not come to the return                               | Help them to find a new time                    |
| `loan_blocked`       | One of them blocked the other while the item is away                | Arrange the return through "Contact our team"   |

2. Compare the photos of the pickup and the return, both scans and the messages. No answer is a sign, not a proof.
3. Decide an amount from 0 to the agreed value, in cents. Write the reason in simple words: both students read it.

```sql
select app.decide_loan(1042, 1200, 'The stain is in the return photo, but not in the pickup photo.');
```

The database takes exactly this part from the card hold, once. If the hold ended already, the borrower gets a message and the saved card is
charged after 48 hours. To lower an amount later, use the same command with the smaller amount: the difference goes back to the card.

**Never take money for a loan in Stripe's Dashboard.** Never decide the full value only because the time ends.

| Answer              | Meaning                                                                    |
| ------------------- | -------------------------------------------------------------------------- |
| `nothing_to_decide` | No report, the 24 hours to answer are not over, or the amount is not lower |
| `amount_invalid`    | Below zero, or more than the agreed value                                  |
| `use_decide_loan`   | You used `app.decide` for a loan                                           |

## A bank asks about a payment

1. Open the dispute in Stripe's Dashboard. Look at the last day to answer.
2. Collect from BARTR: the time of both scans, the photos of the handoff, the description of the item, and the messages about the meeting.
3. Decide: answer with this record, or accept the loss. You can answer **once**.
4. Do nothing in our database. Our worker reads the decision of the bank, and books it.

A bank needs 2 to 3 months. The seller sees "Bank review", and only this payment waits.

## Close what a seller owes

Only after a message to the student, and with a second person. The company pays it.

```sql
select app.close_debt('the username');
```

## Find a payment

```sql
select exchange.number, payment.state, payment.intent, payment.item_cents, payment.fee_cents, payment.tax_cents, payment.kept_cents
from app.payments payment join app.exchanges exchange on exchange.id = payment.exchange_id where exchange.number = 1042;
```

Search Stripe's Dashboard for the `intent` (`pi_...`). Every object that we make has our number in its "metadata".

## Find a difference

`platform` is BARTR's own balance. `acct_...` is the balance of one seller.

1. In Stripe, open the balance activity since `since`. Compare it with `select * from app.ledger_entries order by id desc limit 50;`.
2. The usual causes: a fee of Stripe for the month, money that the company added, or something that a person did in the Dashboard.
3. A fee or company money is written down with one entry. Then the next comparison closes the line by itself:

```sql
select app.post_entry('stripe_cost', 'fee 2027-02', '[{"account": "company_costs", "cents": 200}, {"account": "stripe_balance", "cents": -200}]');
select app.post_entry('company_money', 'deposit 1', '[{"account": "stripe_balance", "cents": 50000}, {"account": "company_paid_in", "cents": -50000}]');
```

## Do a job again

```sql
select id, kind, payload, last_problem from app.jobs where state = 'needs_person';
update app.jobs set state = 'waiting', tries = 0, run_at = now() where id = 123;
```

When you solved it by hand, close it: `update app.jobs set state = 'done', done_at = now() where id = 123;`.

Each job is safe to run again: it does the work once, or sees that it is done. To play a message of Stripe again, use "Resend" at the event
in Stripe's Dashboard.

## Stop new payments

```sql
update app.feature_flags set is_on = false where name = 'paid_deals';
```

Open deals finish. Refunds and withdrawals always continue.

## Before real money

A person does each point, in this order. Until all of them are done, `paid_deals` stays off.

- [ ] Stripe confirmed in writing: our business model, students as sellers, and the withdrawal cost. See the [questions](seller-accounts.md#questions-for-stripe)
- [ ] The [phone test](express-device-test.md) passed on a real iPhone and a real Android phone
- [ ] A lawyer read the terms for sellers, refunds, disputes and debts. A tax adviser confirmed the sales tax
- [ ] **The payouts of BARTR's own Stripe balance are set to manual.** Otherwise Stripe sends student money to BARTR's bank
- [ ] The reserve: the company's money is in the balance, booked as `company_money`, and the floor is in `app.reserve_rule`
- [ ] The prices are in `app.price_rules` and the limits in `app.limits`
- [ ] Restricted live keys are in the secrets of the production project, and nowhere else
- [ ] Two webhook endpoints with version `2026-12-16.endive`. Each one gets exactly the events in [messages.json](../../tools/stripe/messages.json), because Stripe accepts no star in a name
- [ ] The clock starts the worker each minute, and `app.needs_person()` is empty
- [ ] Two people know this page. One of them looks each day **[DECIDE: who]**
- [ ] One payment, one refund and one withdrawal with the team's own cards
