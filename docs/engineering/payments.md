# Payment plan

How money moves, and which Stripe parts we use. A lawyer and Stripe must confirm the points at the end
before real money is used.

## The steps

| Moment                                                | Stripe                                  | BARTR's ledger                   |
| ----------------------------------------------------- | --------------------------------------- | -------------------------------- |
| Before selling, lending or receiving cash             | Earnings setup                          | Nothing                          |
| The buyer pays in the app after the offer is accepted | Hold the buyer's card (manual capture)  | Nothing yet                      |
| Both confirm the handoff                              | Take the money (capture)                | The seller's part is "waiting"   |
| The report time ends, and no report is open           | Transfer to the seller's Stripe balance | The seller's part is "available" |
| The student withdraws                                 | Payout to the bank                      | "On its way", then "paid"        |
| The meeting does not happen                           | Cancel the hold. Nothing was charged    | Nothing                          |

The report time is [DECIDE: 24 hours] after a sale or a swap with cash. A loan ends when the lender taps "Accept and complete", or after
the 48 hour inspection.

Who can earn, when, and why we use Express: [student accounts](seller-accounts.md). What happens when a step fails:
[when money goes wrong](payment-recovery.md). Every case in one list: [Stripe cases](stripe-cases.md).

**Why the seller waits until the report time ends.** In the sandbox, a stand-in seller withdrew $20. Then we took the
transfer back and refunded the buyer's full $25. The buyer got the money. The seller's Stripe balance was **$20 below zero**,
Stripe kept its card fee, and BARTR is responsible for both. Waiting a short time is the cheapest protection we have.

### When the seller gets money

| Step                                         | Usual time, United States                                                 |
| -------------------------------------------- | ------------------------------------------------------------------------- |
| The card is charged at the handoff           | At once                                                                   |
| The card money arrives in our Stripe balance | 2 business days                                                           |
| The seller's part is ready to withdraw       | The later one: the end of the report time, or the arrival of the money    |
| "Withdraw" to the bank                       | 1 to 2 business days                                                      |
| The **first** payout of a new Stripe account | Usually 7 to 14 days. Not confirmed for sellers of a platform: ask Stripe |

So the app says "about 2 business days", never "tomorrow". We use `source_transaction` for each transfer: it waits for the money
of this sale. Without it, a transfer fails when our balance is too small, and Stripe does not try again.

### Every kind of exchange

| Exchange                  | Who must be ready to earn   | Money                                                                                                           |
| ------------------------- | --------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Sale                      | Seller                      | Hold, charge at the handoff, transfer after the report time                                                     |
| Swap with cash            | The student who receives it | The cash part works like a sale                                                                                 |
| Swap without cash, a gift | Nobody                      | None                                                                                                            |
| Loan                      | Lender                      | The rental price and the service fee are charged at the pickup. The item's value is a card hold                 |
| Damage or loss            | Lender                      | A person decides, we take that part of the hold, then transfer it                                               |
| Refund                    | Nobody                      | Not transferred yet: refund. Already transferred: ask for the seller's part back, then refund **in every case** |

### Withdrawing

Each payout costs BARTR 0.25% + 25 cents, and $2 in each month a student receives one. A single withdrawal of $30
costs about $2.33. So payouts are `manual` and the student chooses when. Our calculation shows that free withdrawals
lose money on almost every small deal, because there is no wallet and all earnings must leave through a payout.

**How the cost is taken:** Stripe has no fee on a payout for our kind of account. So the bank gets the amount without the cost, and we
take the cost back from the seller's oldest transfer. If the bank returns the money, the cost goes back too. [Ask Stripe if this is allowed]

**A new Stripe account does two things that we do not want:** it pays out by itself, and it may take money from the student's bank.
Our worker switches both off before it sends any money.

**Proposal:** the student pays a small withdrawal cost. The app shows it before the first listing and before each withdrawal,
and says "Wait and withdraw several deals together to pay it once". [DECIDE: the amount] A lender always receives the full
rental price first. Only the withdrawal has a cost.

### Risks outside one payment

| Risk                                     | What we do                                                                                         |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Students without an SSN or ITIN          | They cannot earn for now. [Ask Stripe](seller-accounts.md#questions-for-stripe)                    |
| Money stays and nobody withdraws it      | Reminders. Stripe holds US money for **at most 2 years**. State law on unclaimed money: 3 years    |
| Holding money for others needs a licence | California has an exception if a written contract makes BARTR the seller's agent. The terms say it |
| BARTR's bank gets student money          | Manual payouts for BARTR's own balance. Ask Stripe for "funds segregation"                         |

Version one does **not** let students pay with their earnings. The money is already in the seller's Stripe
account then, and a stored balance can have its own legal rules.

We never write "escrow". Stripe does not offer it.

## Decisions

| Topic           | We use                                         | Why                                                              |
| --------------- | ---------------------------------------------- | ---------------------------------------------------------------- |
| Payment type    | Separate charges and transfers                 | The money can wait until the report time ends                    |
| Seller accounts | Accounts v2 with the `recipient` setup         | The current type. Older types are not for new projects           |
| Checkout        | PaymentSheet in the app                        | Card details never touch our code. Supports Apple and Google Pay |
| Hold            | `capture_method: manual`                       | A normal online card hold lasts about 7 days                     |
| Events          | `supabase/functions/stripe-webhook`            | Checks the signature, saves each event once                      |
| Keys            | Test key at home, restricted key on the server | A restricted key can do less harm if it leaks                    |

Always read `capture_before` from the charge. The exact length depends on the card.

## Stripe products

| Product   | Decision                     | Reason                                                                                         |
| --------- | ---------------------------- | ---------------------------------------------------------------------------------------------- |
| Payments  | Build now                    | Holds, charges and refunds                                                                     |
| Connect   | Build now                    | Pays sellers                                                                                   |
| Tax       | Prepare now, switch on later | See below                                                                                      |
| Billing   | Not in version one           | It is for memberships. In the iPhone app a digital membership must use Apple's purchase system |
| Invoicing | No code                      | If a sponsor or a club pays BARTR, a person sends an invoice from the Stripe Dashboard         |

### Tax

California says that a marketplace that takes orders or payment for its sellers **is the retailer** for
those sales. It is so even when the seller alone would not need a permit
([Regulation 1684.5](https://cdtfa.ca.gov/lawguides/vol1/sutr/1684-5.html)). So we plan for BARTR to
collect sales tax, and a tax adviser confirms it.

- **Now:** every price has a tax line in whole cents. It is zero. The ledger has its own tax account, so tax
  never mixes with BARTR's money or a student's money.
- **Before the first real sale:** the company gets a seller's permit. We add the registration in Stripe and
  switch the calculation on. Without a registration Stripe collects nothing and gives no warning.
- **Place:** the campus where the handoff happens.
- **Ask the adviser:** paid borrowing, swaps with cash, free items, refunds, and tax forms for sellers.

### Holds for loans

We use **standard holds only**. Stripe refused a longer hold for our account, and it belongs to a special price
plan (IC+). A loan is at most 72 hours, so one standard hold is enough when the item comes back on time.

The **borrower confirms the hold in the app at the pickup**. With the student present it lasts 7 days on every card brand. A
Visa hold that our server places alone lasts only 4 days and 18 hours. `capture_before` decides, not our calculation.

The same is true for a **sale**. The buyer confirms the payment in the app after the seller accepts, and the
meeting is within 5 days. If our server placed that hold alone, a Visa hold would end before day 5.

One confirmation at the pickup does two things. First the hold for the value, which also saves the card. Then our server charges nothing
yet, but holds the rental price and the service fee with the same card. Both must be held before the phones can scan. The price is
taken at the scan, like in a sale. If the bank refuses the second one, the payment sheet opens again for this amount only.

Tested in Stripe's sandbox with `tools/stripe/test-loans.mjs`:

| What                                            | What Stripe does                                                                                        |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| A part of the hold                              | Possible once. The rest is released at once                                                             |
| A new hold with the saved card, without student | Works, but only without `setup_future_usage`. The bank may ask a question: then it counts as "no"       |
| A charge after the hold ended                   | Works off session. Two tries and the payment in the app use **one** PaymentIntent, so nobody pays twice |
| The card is not at Stripe any more              | Counts as "no"                                                                                          |

All times and the cases late, damaged and missing are in [borrowing rules](borrowing-rules.md).

## Build order

The detailed plan is [here](../superpowers/plans/2026-12-30-stripe-connect.md).

1. Receive events safely. **Done**, with tests.
2. Ledger: two lines for every movement, whole cents, never edited.
3. Earnings setup, then the hold when an offer is accepted.
4. Capture when both confirm. Cancel when the time ends.
5. Transfer after the report time, and withdrawals.
6. Refunds, disputes and a daily comparison between Stripe and our ledger. What a person does: [runbook](payments-runbook.md).

`npm run test:stripe` runs holds, charges, refunds, disputes and the seller setup in Stripe's test system.

## Open questions

- **Agent of the seller.** A lawyer writes this sentence into the terms, and confirms it for sales, swap cash
  and damage payments.
- **Who carries a loss.** Our setup makes BARTR pay when a seller's balance goes below zero. Stripe recommends this for our payment type, because the charge is on our account. So BARTR needs a [reserve of its own money](payment-recovery.md#the-company-reserve)
- **Protecting student balances.** BARTR's Stripe payouts must be manual, so money that belongs to students
  is never sent to BARTR's bank. Stripe also has a preview called funds segregation. Ask for it.
- **Holding student balances.** A lawyer must confirm how long money may stay, and when we send reminders.
- **Who owns the Stripe account.** Going live needs a legal company name and an owner.

## Sources

- [What Stripe asks a seller](https://docs.stripe.com/connect/required-verification-information)
- [The form inside the app](https://docs.stripe.com/connect/supported-embedded-components/account-onboarding)
- [How long money can stay](https://docs.stripe.com/connect/manual-payouts)
- [California: agent of the payee](https://dfpi.ca.gov/rules-enforcement/laws-and-regulations/opinion-letters-by-law-subject/agent-of-payee-exemption-online-platform-for-goods-or-services/)
- [California: unclaimed money](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CCP&sectionNum=1520.)
- [When payouts arrive](https://docs.stripe.com/payouts)
- [Separate charges and transfers](https://docs.stripe.com/connect/separate-charges-and-transfers)
- [Place a hold](https://docs.stripe.com/payments/place-a-hold-on-a-payment-method)
- [Extended holds](https://docs.stripe.com/payments/extended-authorization)
- [Create marketplace accounts](https://docs.stripe.com/connect/marketplace/tasks/create)
- [Tax for marketplaces](https://docs.stripe.com/tax/tax-for-marketplaces)
