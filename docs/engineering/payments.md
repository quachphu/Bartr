# Payment plan

How money moves, and which Stripe parts we use. A lawyer and Stripe must confirm the points at the end
before real money is used.

## The four steps

| Moment                      | Stripe                                 | BARTR's ledger                |
| --------------------------- | -------------------------------------- | ----------------------------- |
| Seller accepts an offer     | Hold the buyer's card (manual capture) | Nothing yet                   |
| Both confirm the handoff    | Take the money (capture)               | Seller's balance grows        |
| The meeting does not happen | Cancel the hold. Nothing was charged   | Nothing                       |
| Seller cashes out           | Set up payouts once, then a transfer   | Balance moves to "on its way" |

A seller does not set up anything to join, list, negotiate, swap, give away or **sell**. We ask at the first
cash-out.

## When a seller sets up Stripe

**Decision: at the first cash-out.** We tested it in the sandbox, and `npm run test:stripe` tests it again.

- The buyer pays BARTR's Stripe balance. This works when the seller has no Stripe account.
- Stripe refuses to move money to a seller who is not ready (`insufficient_capabilities_for_transfer`). So
  no mistake in our code can pay an unknown person.
- We create the seller's account in the background when the student taps **Begin**, not when they join.

| Moment                    | Stripe asks for                                 | Without it                      |
| ------------------------- | ----------------------------------------------- | ------------------------------- |
| First cash-out            | Name (we fill it in), a bank account, the terms | The money stays in the balance  |
| About $1,500 received     | Date of birth, last 4 digits of the SSN or ITIN | Payouts stop at about $3,000    |
| Any time Stripe is unsure | A photo of an ID                                | Payouts stop. BARTR still works |

The amounts are Stripe's rules for our setup in December 2026. They can change, so the code never contains
them. It reads what Stripe asks for.

The seller sees Stripe's form inside the app. Because we use the `express` setup, Stripe first confirms the
person in a **Stripe window**. We cannot remove or restyle that window. They never see a Stripe
dashboard and never make a separate Stripe account by themselves.

### Every kind of exchange

| Exchange                  | Seller needs Stripe     | Money                                                                |
| ------------------------- | ----------------------- | -------------------------------------------------------------------- |
| Sale                      | Only to cash out        | Hold, then charge when both confirm                                  |
| Swap with cash            | Only to cash out        | The cash part works like a sale                                      |
| Swap without cash, a gift | Never                   | None                                                                 |
| Borrow                    | Only if paid for damage | The fee goes to BARTR. The deposit is a hold on the borrower's card  |
| Damage or loss            | Only to cash out        | A person decides, we charge that part, it enters the owner's balance |
| Refund                    | No                      | **First** take the seller's part back, **then** refund the buyer     |

The order of a refund matters. In the sandbox Stripe refused a refund because the money was already with the
seller. Stripe also keeps its fee after a refund, so BARTR needs a small amount of its own money in the
balance.

### Risks, and how we make them small

| Risk                                                   | What we do                                                                                               |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| An unknown person sells                                | School email first. Money stays with us until Stripe knows them. [DECIDE: highest balance, example $500] |
| A buyer disputes after a cash-out                      | BARTR pays Stripe and takes it back from the seller if it can. This is our cost in the chosen setup      |
| The check fails                                        | The balance stays. Fix it, send an ID, or ask us. Never a dead end                                       |
| The bank sends the money back                          | Stripe tells us why. The amount and our fee return to the balance                                        |
| Students from other countries                          | They need a US bank account. **Ask Stripe** what it accepts without an SSN or ITIN                       |
| Nobody collects the money                              | Reminders. Stripe holds US money for **at most 2 years**. State law on unclaimed money: 3 years          |
| Holding money for others needs a licence in California | An exception exists if a written contract makes BARTR the seller's agent. The terms must say it          |
| BARTR's bank gets student money                        | Manual payouts for BARTR's own balance. Ask Stripe for "funds segregation"                               |

We never write "escrow". Stripe does not offer it.

## Decisions

| Topic           | We use                                         | Why                                                              |
| --------------- | ---------------------------------------------- | ---------------------------------------------------------------- |
| Payment type    | Separate charges and transfers                 | The money can wait in the balance until the seller asks          |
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

### Borrowing without the special price plan

Stripe refused a 30-day hold for our account, so version one lends for up to 7 days. We tested a hold that
**renews itself**: a second hold on the saved card worked without the student, and part of it could be
taken for damage.

| Moment                | What happens                                                                                   |
| --------------------- | ---------------------------------------------------------------------------------------------- |
| Offer accepted        | Hold the borrow price. The student agrees to save the card for this borrow                     |
| Handoff, both scan    | Charge the borrow price. Place the damage hold. If it fails, the item is not handed over       |
| 2 days before it ends | Place a new hold, then release the old one. Read the end date from Stripe, never assume 7 days |
| Return, both scan     | The owner has a short time to report damage. Then the hold is released                         |
| Damage or lost        | A person decides. Take only that part, never more than the agreed amount                       |

A renewed hold can be refused. Then we tell both people and a person looks at it. We never charge
automatically because a renewal failed. For a short moment two holds can be visible on a debit card, so
the damage hold needs a low limit.

The rules and how other companies do it are in [borrowing rules](borrowing-rules.md).

## Build order

The detailed plan is [here](../superpowers/plans/2026-12-30-stripe-connect.md).

1. Receive events safely. **Done**, with tests.
2. Ledger: two lines for every movement, whole cents, never edited.
3. Hold when an offer is accepted.
4. Capture when both confirm. Cancel when the time ends.
5. Seller setup and cash-out.
6. Refunds, disputes and a daily comparison between Stripe and our ledger.

`npm run test:stripe` runs holds, charges, refunds, disputes and the seller setup in Stripe's test system.

## Open questions

- **Agent of the seller.** A lawyer writes this sentence into the terms, and confirms it for sales, swap cash
  and damage payments.
- **Paying with the balance.** The design lets students buy with their balance. A lawyer must confirm that
  this stored balance is allowed.
- **Who carries a loss.** Our setup makes BARTR pay when a seller's balance goes below zero. Stripe advises
  new companies to let Stripe carry it. The owner chose this setup. It cannot be changed for an account later.
- **No SSN and no ITIN.** Ask Stripe support what these students can use.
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
- [Depop, which also asks later](https://depophelp.zendesk.com/hc/en-gb/articles/9057092334865-How-do-I-get-paid-US)
- [Separate charges and transfers](https://docs.stripe.com/connect/separate-charges-and-transfers)
- [Place a hold](https://docs.stripe.com/payments/place-a-hold-on-a-payment-method)
- [Extended holds](https://docs.stripe.com/payments/extended-authorization)
- [Create marketplace accounts](https://docs.stripe.com/connect/marketplace/tasks/create)
- [Tax for marketplaces](https://docs.stripe.com/tax/tax-for-marketplaces)
