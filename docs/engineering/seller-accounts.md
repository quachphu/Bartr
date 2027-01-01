# Student accounts and financial verification

One student has **one BARTR account**. Three things in it are separate, and each can change alone.

| Part                       | Question it answers             | Who decides                     | Needed for                     |
| -------------------------- | ------------------------------- | ------------------------------- | ------------------------------ |
| **Student verification**   | Is this a student, 18 or older? | BARTR, with the school email    | Everything except looking      |
| **Payment setup**          | Can this student pay?           | Stripe, with a saved card       | Buying, borrowing, paying cash |
| **Financial verification** | May this student receive money? | Stripe. We only read its answer | Anything that can earn money   |

## What each student can do

| Action                                   | Card | Financial verification                      |
| ---------------------------------------- | ---- | ------------------------------------------- |
| Look, save, make a listing **draft**     | No   | No                                          |
| Buy                                      | Yes  | No                                          |
| Borrow                                   | Yes  | No                                          |
| Give away, ask for a gift                | No   | No                                          |
| Swap without cash                        | No   | No                                          |
| Swap, and **pay** the difference         | Yes  | No                                          |
| Swap, and **receive** the difference     | No   | **Yes**, before the offer can be accepted   |
| **Sell**                                 | No   | **Yes**, before the listing is public       |
| **Lend**, free or paid                   | No   | **Yes**, because damage can lead to payment |
| Get a **refund** for something they paid | No   | No. It goes back to the card. Not earnings  |

We check at three moments, always in the backend: when the listing becomes public, when an offer is accepted,
and at the handoff. A draft is never lost when the check is not finished.

## When is a student "verified"?

`active` is **not enough**. In the sandbox a seller with only a name, a bank account and accepted terms became
`active`, while Stripe still showed the person as `unverified`. So our rule has three parts, all read from
Stripe:

1. `stripe_balance.stripe_transfers` is `active`, **and**
2. `stripe_balance.payouts` is `active`, **and**
3. `requirements.entries` has nothing open that the student must do. We also wait for entries that are only
   `eventually_due`.

For part 3 we ask for everything at the start (Stripe calls this up-front onboarding). The student does it
once, and there is no surprise after the first sales.

| State we show | From Stripe                                    | The student can                                                                                     |
| ------------- | ---------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Not started   | No Stripe account                              | Everything without earnings                                                                         |
| Not finished  | Entries wait for the student                   | The same. "Continue" opens the form again                                                           |
| Being checked | `pending`, or Stripe works on it               | The same. Drafts publish after the answer, if they want                                             |
| Verified      | The rule above                                 | Everything                                                                                          |
| Action needed | A new entry has a deadline, but it still works | Everything, with a notice that says what and when                                                   |
| Paused        | A capability is `restricted`                   | No new earnings. Before the handoff the deal stops and nobody is charged. After it, the money waits |
| Not possible  | Stripe says no                                 | Everything without earnings. Contact us                                                             |

**No dollar amount is written in code or shown to students.** Stripe's public page names amounts for some
details, but our sandbox did not enforce them, and Stripe can change them or ask at any time. We say: "Stripe may ask for
more details later."

## Express or "none"?

**Decision: stay with `express`.** "None" removes one sign-in window. It moves work to BARTR that never ends.

| Topic                    | `express`                                                                                                            | `none`                                                                               | Better         |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | -------------- |
| Identity checks          | Stripe collects them, also when rules change                                                                         | BARTR must collect them, and ask again when rules change                             | Express        |
| Negative balances        | **BARTR pays**                                                                                                       | **BARTR pays**                                                                       | Same           |
| Disputes                 | **BARTR pays**, because the charge is on our account                                                                 | **BARTR pays**                                                                       | Same           |
| Seller support           | Stripe and BARTR                                                                                                     | BARTR only                                                                           | Express        |
| Restrictions and repair  | Stripe contacts the seller. Our banner and the Express Dashboard show it                                             | We must see it, explain it and collect the answer                                    | Express        |
| Bank account and payouts | The seller changes the bank in Stripe's pages. After the form was opened, our API could not                          | Our API can. So can a thief who breaks into our backend                              | Express        |
| Tax forms                | **BARTR files.** Delivery through the Express Dashboard is ready                                                     | **BARTR files.** We must build consent and delivery, or invite them later            | Express        |
| Security and privacy     | Our server can never accept the terms. After the student opens the form, it also cannot write an SSN. We tested both | Our server could. A mistake is more dangerous. Stripe advises our own 2-step sign-in | Express        |
| Cost from Stripe         | $2 each month with a payout, and 0.25% + 25¢ for each payout                                                         | The same                                                                             | Same           |
| Cost to build and keep   | Lower                                                                                                                | Higher. With our own forms, a review at least every six months                       | Express        |
| React Native and Expo    | Same package. Stripe's sign-in opens in a secure window                                                              | Same package. The window can be switched off                                         | None, a little |
| Look and feel            | One step that looks like Stripe, with our name, color and icon                                                       | Everything looks like BARTR                                                          | None           |
| Change later             | Not possible for an existing account                                                                                 | Not possible for an existing account                                                 | Same           |

Stripe's own table calls Express work "low" and the fully own version "significantly higher", and says it
fits companies "with significant engineering resources".

**When to look again:** many students stop exactly at the sign-in window. We measure it: started, sign-in opened,
sign-in done, finished.

### If we change later

The dashboard type of an account is permanent. The API answered: "You cannot change dashboard via API once it
has been set." Changing means a **new** Stripe account for each seller, and each seller verifies again. To keep
that possible:

- `app.payout_accounts` saves the type with each account, and a student can have an old and a new one.
- The rest of the code asks "may this student earn?", never "is this Express?".
- Money in the old account is paid out before it is closed.

## What stays inside BARTR with Express

| Page                          | Where                                                                                        |
| ----------------------------- | -------------------------------------------------------------------------------------------- |
| Why we ask, what you need     | Our own screen                                                                               |
| Identity, bank account, terms | `ConnectAccountOnboarding`, inside the app, after Stripe's sign-in                           |
| "Stripe needs something"      | `ConnectNotificationBanner`, inside the app, and our own text                                |
| Earnings, what waits and why  | Our own screen, from our ledger                                                              |
| Withdraw, list of payouts     | Our own screen. `ConnectPayouts` is the second choice                                        |
| Change the bank account       | `ConnectPayouts`, or the Express Dashboard                                                   |
| Tax forms                     | Express Dashboard, in the phone's **browser**. Stripe does not allow it inside an app window |

Stripe's React Native page lists four parts: onboarding, payments, payouts and the banner. The package also has
an account management part, but the page does not list it. So we do not plan with it.

Expo 58 supports version `0.81.0` of the package. Version `0.88.1` exists. We stay on the one Expo supports. It
needs a development build, not Expo Go.

## Students without an SSN

- Stripe accepts an **ITIN** in place of an SSN. An ITIN comes from the IRS and needs a tax reason.
- For a person who sells under their own name, Stripe's help page says it **cannot support** someone who has
  neither. Another Stripe page lets a person choose their nationality instead, but it is for companies that
  signed up directly with Stripe, not for sellers of a platform like ours.
- So we do not promise anything. The screen says: "You need an SSN or an ITIN. Without one you can still buy,
  borrow, swap and give away."
- BARTR does not give advice about visas or taxes. The screen names the school's international office.

## What we could not prove

Our Stripe account is **not activated**. Without that there are no live requirements to read, and the sandbox
is softer than real life. Stripe says so, and we saw it: a hold that should last less than 5 days on Visa showed
7 days.

Before the first real seller, a person does this:

1. Activate the Stripe account with the company details and finish the Connect platform profile.
2. Ask Stripe the questions below, in writing.
3. One team member becomes the first live seller. Compare `requirements.entries` with this page.

**Questions for Stripe**

1. For `express`, `recipient`, United States, individual, separate charges and transfers: which details are
   required in live mode, and when?
2. Can a student who lives in the US, and has no SSN and no ITIN, be paid? With which document?
3. Do you approve a campus marketplace for used clothes with short loans and a hold as the deposit?
4. Which pages of the React Native package are supported for Express sellers? Is account management one of them?
5. Can we use "funds segregation", so student money is separate from BARTR's money?

## Sources

- [Account types compared](https://docs.stripe.com/connect/accounts)
- [Recommended setups by charge type](https://docs.stripe.com/connect/integration-recommendations)
- [The dashboard type is permanent](https://docs.stripe.com/connect/design-an-integration)
- [Who collects identity details](https://docs.stripe.com/connect/accounts-v2/connected-account-configuration)
- [Parts for React Native](https://docs.stripe.com/connect/supported-embedded-components?platform=react-native)
- [Express Dashboard](https://docs.stripe.com/connect/express-dashboard)
- [Disputes](https://docs.stripe.com/connect/disputes), [negative balances](https://docs.stripe.com/connect/account-balances)
- [Who files 1099 forms](https://docs.stripe.com/connect/tax-reporting)
- [SSN and ITIN](https://support.stripe.com/questions/business-rep-owner-tax-id-requirements-for-us-companies-sole-proprietorship-accounts)
- [Prices](https://stripe.com/connect/pricing)
