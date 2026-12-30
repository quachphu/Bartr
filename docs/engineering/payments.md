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

| Product   | Now          | Reason                                                                                    |
| --------- | ------------ | ----------------------------------------------------------------------------------------- |
| Payments  | Yes          | Holds, captures and refunds                                                               |
| Connect   | Yes          | Pays sellers                                                                              |
| Tax       | Decide first | It collects nothing until BARTR is registered for tax. Ask a tax adviser who must collect |
| Billing   | Later        | It is for memberships. Inside the iPhone app those must use Apple's purchase system       |
| Invoicing | Later        | Students do not need invoices. It could help if a company pays BARTR                      |

## Build order

1. Receive events safely. **Done**, with tests.
2. Ledger: two lines for every movement, whole cents, never edited.
3. Hold when an offer is accepted.
4. Capture when both confirm. Cancel when the time ends.
5. Seller setup and cash-out.
6. Refunds, disputes and a daily comparison between Stripe and our ledger.

`npm run test:stripe` runs hold, capture, refund and cancel in Stripe's test system.

## Open questions

- **Borrowing up to 30 days.** A normal hold ends after about 7 days. A 30-day hold needs a special
  Stripe price plan (IC+) and is not possible for every card. We need another way to cover damage.
- **Tax.** Who must collect sales tax for used clothes sold through a marketplace in California?
- **Holding student balances.** A lawyer must confirm how long money may stay in the balance.
- **Who owns the Stripe account.** Going live needs a legal company name and an owner.

## Sources

- [Separate charges and transfers](https://docs.stripe.com/connect/separate-charges-and-transfers)
- [Place a hold](https://docs.stripe.com/payments/place-a-hold-on-a-payment-method)
- [Extended holds](https://docs.stripe.com/payments/extended-authorization)
- [Create marketplace accounts](https://docs.stripe.com/connect/marketplace/tasks/create)
- [Tax for marketplaces](https://docs.stripe.com/tax/tax-for-marketplaces)
