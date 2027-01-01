# Payment plan

How money moves, and which Stripe parts we use. A lawyer and Stripe must confirm the points at the end
before real money is used.

## The steps

| Moment                                                | Stripe                                  | BARTR's ledger                   |
| ----------------------------------------------------- | --------------------------------------- | -------------------------------- |
| Before selling, lending or receiving cash             | Financial verification                  | Nothing                          |
| The buyer pays in the app after the offer is accepted | Hold the buyer's card (manual capture)  | Nothing yet                      |
| Both confirm the handoff                              | Take the money (capture)                | The seller's part is "waiting"   |
| The report time ends, and no report is open           | Transfer to the seller's Stripe balance | The seller's part is "available" |
| The student withdraws                                 | Payout to the bank                      | "On its way", then "paid"        |
| The meeting does not happen                           | Cancel the hold. Nothing was charged    | Nothing                          |

The report time is [DECIDE: 24 hours] after a sale or a swap, and 48 hours after a loan comes back.

Who needs verification, when, and why we use Express: [student accounts](seller-accounts.md).

**Why the seller waits until the report time ends.** We tested a refund after the seller had already withdrawn.
The seller's Stripe balance went **below zero**, and BARTR has to pay when the seller does not. Waiting a short time is
the cheapest protection we have.

### Every kind of exchange

| Exchange                  | Who must be verified        | Money                                                                                                    |
| ------------------------- | --------------------------- | -------------------------------------------------------------------------------------------------------- |
| Sale                      | Seller                      | Hold, charge at the handoff, transfer after the report time                                              |
| Swap with cash            | The student who receives it | The cash part works like a sale                                                                          |
| Swap without cash, a gift | Nobody                      | None                                                                                                     |
| Loan                      | Lender                      | The price is charged at the pickup. The deposit is a hold                                                |
| Damage or loss            | Lender, already verified    | A person decides, we take that part of the hold, then transfer it                                        |
| Refund                    | Nobody                      | Not transferred yet: refund. Already transferred: **first** take the seller's part back, **then** refund |

Stripe keeps its fee after a refund, so BARTR needs a small amount of its own money in the balance.

### Withdrawing

Each payout costs BARTR 0.25% + 25 cents, and $2 in each month a student receives one. A single withdrawal of $30
costs about $2.33. So payouts are `manual`: the student chooses when, and BARTR does not pay for many small
ones. [DECIDE: does the student pay a fee, and how much?] It can be taken back from the transfer before the
payout. We tested this.

### Risks, and how we make them small

| Risk                                           | What we do                                                                                            |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| An unknown person sells                        | Not possible. Verification comes before the listing is public                                         |
| A buyer disputes after the payout              | BARTR pays Stripe and takes it back from the seller if it can. [DECIDE: lower limits for new sellers] |
| Stripe pauses a seller in the middle of a deal | No new earnings. The buyer is safe. The seller's part waits until Stripe is satisfied                 |
| The bank sends the money back                  | Stripe tells us why. The amount and our fee return                                                    |
| Students without an SSN or ITIN                | They cannot earn for now. [Ask Stripe](seller-accounts.md#questions-for-stripe)                       |
| Money stays and nobody withdraws it            | Reminders. Stripe holds US money for **at most 2 years**. State law on unclaimed money: 3 years       |
| Holding money for others needs a licence       | California has an exception if a written contract makes BARTR the seller's agent. The terms say it    |
| BARTR's bank gets student money                | Manual payouts for BARTR's own balance. Ask Stripe for "funds segregation"                            |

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

| Rule                                                        | Why                                                                                                                                                           |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The **borrower confirms the hold in the app at the pickup** | A hold with the student present lasts 7 days. On Visa a hold placed by our server alone lasts only 4 days and 18 hours. A full loan needs 6 days and 12 hours |
| Read `capture_before` after each hold                       | The card decides, not our calculation. Less than the loan length + 84 hours left: no handoff. For 72 hours that is 6 days and 12 hours                        |
| Never place the deposit hold when the offer is accepted     | The time would run before the loan starts                                                                                                                     |
| One hold can be used once                                   | After we take a part, the rest is released                                                                                                                    |

The same is true for a **sale**. The buyer confirms the payment in the app after the seller accepts, and the
meeting is within 5 days. If our server placed that hold alone, a Visa hold would end before day 5.

The full timeline is in [borrowing rules](borrowing-rules.md).

## Build order

The detailed plan is [here](../superpowers/plans/2026-12-30-stripe-connect.md).

1. Receive events safely. **Done**, with tests.
2. Ledger: two lines for every movement, whole cents, never edited.
3. Financial verification, then the hold when an offer is accepted.
4. Capture when both confirm. Cancel when the time ends.
5. Transfer after the report time, and withdrawals.
6. Refunds, disputes and a daily comparison between Stripe and our ledger.

`npm run test:stripe` runs holds, charges, refunds, disputes and the seller setup in Stripe's test system.

## Open questions

- **Agent of the seller.** A lawyer writes this sentence into the terms, and confirms it for sales, swap cash
  and damage payments.
- **Who carries a loss.** Our setup makes BARTR pay when a seller's balance goes below zero. Stripe recommends this for our payment type, because the charge is on our account. So BARTR needs a
  reserve of its own money. [DECIDE: how much]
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
- [Separate charges and transfers](https://docs.stripe.com/connect/separate-charges-and-transfers)
- [Place a hold](https://docs.stripe.com/payments/place-a-hold-on-a-payment-method)
- [Extended holds](https://docs.stripe.com/payments/extended-authorization)
- [Create marketplace accounts](https://docs.stripe.com/connect/marketplace/tasks/create)
- [Tax for marketplaces](https://docs.stripe.com/tax/tax-for-marketplaces)
