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

A seller does not set up a Stripe account to list an item. We ask only at the first cash-out.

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

**The team decides:** days to pick up, extra days before "late", time to report damage, highest item value.

## Build order

The detailed plan is [here](../superpowers/plans/2026-12-30-stripe-connect.md).

1. Receive events safely. **Done**, with tests.
2. Ledger: two lines for every movement, whole cents, never edited.
3. Hold when an offer is accepted.
4. Capture when both confirm. Cancel when the time ends.
5. Seller setup and cash-out.
6. Refunds, disputes and a daily comparison between Stripe and our ledger.

`npm run test:stripe` runs hold, capture, refund and cancel in Stripe's test system.

## Open questions

- **When a seller sets up Stripe.** The app design asks at the first cash-out. Stripe's build guide says to
  charge only when the seller is ready. We must choose one.
- **Protecting student balances.** BARTR's Stripe payouts must be manual, so money that belongs to students
  is never sent to BARTR's bank. Stripe also has a preview called funds segregation. Ask for it.
- **Holding student balances.** A lawyer must confirm how long money may stay in the balance.
- **Who owns the Stripe account.** Going live needs a legal company name and an owner.

## Sources

- [Separate charges and transfers](https://docs.stripe.com/connect/separate-charges-and-transfers)
- [Place a hold](https://docs.stripe.com/payments/place-a-hold-on-a-payment-method)
- [Extended holds](https://docs.stripe.com/payments/extended-authorization)
- [Create marketplace accounts](https://docs.stripe.com/connect/marketplace/tasks/create)
- [Tax for marketplaces](https://docs.stripe.com/tax/tax-for-marketplaces)
