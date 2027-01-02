# Student accounts and earnings setup

One student has **one BARTR account**. Three things in it are separate, and each can change alone.

| Part                     | Question it answers                    | Who decides                     | Needed for                     |
| ------------------------ | -------------------------------------- | ------------------------------- | ------------------------------ |
| **Student verification** | Is this a student, 18 or older?        | BARTR, with the school email    | Everything except looking      |
| **Payment setup**        | Can this student pay?                  | Stripe, with a saved card       | Buying, borrowing, paying cash |
| **Earnings setup**       | Can Stripe pay this student right now? | Stripe. We only read its answer | Anything that can earn money   |

**Earnings setup is not an identity check by BARTR.** "Ready to earn" means: Stripe can receive and pay out money for this
account. It does not mean that Stripe confirmed who the person is. In the sandbox a seller could receive money while Stripe
still showed the person as `unverified`. For Express sellers Stripe does not even show us the result. So no screen, message or
document says "identity verified". The only badge for other students is **"Student"**, from the school email.

## What each student can do

| Action                                   | Card | Ready to earn                                 |
| ---------------------------------------- | ---- | --------------------------------------------- |
| Look, save, make a listing **draft**     | No   | No                                            |
| Buy                                      | Yes  | No                                            |
| Borrow                                   | Yes  | No                                            |
| Give away, ask for a gift                | No   | No                                            |
| Swap without cash                        | No   | No                                            |
| Swap, and **pay** the difference         | Yes  | No                                            |
| Swap, and **receive** the difference     | No   | **Yes**                                       |
| **Sell**                                 | No   | **Yes**                                       |
| **Lend**, also for $0                    | No   | **Yes**, because damage can lead to a payment |
| Get a **refund** for something they paid | No   | No. It goes back to the card. Not earnings    |

## One rule for everyone

There is one function in the backend, `app.earning_status(student)`. Every other part asks it. It has one definition of ready,
and it is the **same for a new student and for a student who earned before**:

> **Ready to earn** = transfers are `active` **and** payouts are `active` **and** nothing waits for the student.
> "Nothing" includes a requirement that is only `eventually_due`.

So a new open requirement always ends "ready". What is still allowed depends only on the step, never on who the student is:

| Step                                                    | Needed                             | Why                                                          |
| ------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------ |
| **Start**: publish to sell or lend, accept a paid offer | Ready to earn                      | No new promise while something is open                       |
| **Finish**: the handoff of a deal that was accepted     | Transfers and payouts are `active` | The buyer did nothing wrong, and the money can still be sent |
| **Send**: the seller's part after the report time       | Transfers are `active`             | If not, the money waits. Nothing is lost                     |
| **Withdraw**                                            | Payouts are `active`               | Stripe's own rule                                            |

- We ask Stripe again, live, before "start" and "finish". The saved answer is only for showing screens.
- Stripe does not answer: the answer is **no**, with "Please try again in a moment".
- Requirements that wait for **Stripe** and not for the student do not block, as long as both are `active`.

| State we show     | From Stripe                                         | Start  | Finish | What the student does                                                    |
| ----------------- | --------------------------------------------------- | ------ | ------ | ------------------------------------------------------------------------ |
| Not started       | No Stripe account                                   | No     | –      | Begin. Drafts are saved                                                  |
| Not finished      | Something waits for the student, never ready before | No     | –      | Continue the form                                                        |
| Being checked     | `pending`. Nothing waits for the student            | No     | –      | Wait. We send a message                                                  |
| **Ready to earn** | The rule above                                      | Yes    | Yes    | Nothing                                                                  |
| Action needed     | Was ready. Something new waits, both still `active` | **No** | Yes    | One button opens exactly this question. Listings are hidden, not deleted |
| Paused            | Transfers or payouts are not `active`               | No     | No     | One button, or contact us. Before the handoff nobody is charged          |
| Not available     | Stripe says no                                      | No     | No     | Everything without earnings still works                                  |

We ask for everything at the start (Stripe calls this up-front onboarding). So "Action needed" should be rare. If the first
live seller shows a far `eventually_due` question that the form cannot answer, this rule would stop everybody. Then
we stop and change the rule on purpose. We do not add a quiet exception.

**No dollar amount is written in code or shown to students.** Stripe's public page names amounts for some details, but our
sandbox did not enforce them, and Stripe can ask at any time. We say: "Stripe may ask for more details later."

## Express or "none"?

**Decision: stay with `express`.** With both types, Stripe's form opens **inside BARTR**. The real difference is one step:
with Express the student first signs in at Stripe with a phone number and a code. "None" removes this step and moves work to
BARTR that never ends. The sign-in also protects the bank account if somebody steals a BARTR account.

No seller account exists yet, so changing is free **today**. Later each seller needs a new account and a new check.

| Topic                    | `express`                                                                                                            | `none`                                                                                                                      | Better         |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------- |
| Identity checks          | Stripe asks, also when rules change                                                                                  | Stripe's form can still ask inside the app. But BARTR must notice each new rule, ask again in time, and show Stripe's terms | Express        |
| Negative balances        | **BARTR pays**                                                                                                       | **BARTR pays**                                                                                                              | Same           |
| Disputes                 | **BARTR pays**, because the charge is on our account                                                                 | **BARTR pays**                                                                                                              | Same           |
| Seller support           | Stripe and BARTR                                                                                                     | BARTR only                                                                                                                  | Express        |
| Restrictions and repair  | Stripe contacts the seller. Our banner and the Express Dashboard show it                                             | We must see it, explain it and collect the answer                                                                           | Express        |
| Bank account and payouts | The seller changes the bank in Stripe's pages. After the form was opened, our API could not                          | Our API can. So can a thief who breaks into our backend                                                                     | Express        |
| Tax forms                | **BARTR files.** Delivery through the Express Dashboard is ready                                                     | **BARTR files.** We must build consent and delivery, or invite them later                                                   | Express        |
| Security and privacy     | Our server can never accept the terms. After the student opens the form, it also cannot write an SSN. We tested both | Our server could. A mistake is more dangerous. Stripe advises our own 2-step sign-in                                        | Express        |
| Cost from Stripe         | $2 each month with a payout, and 0.25% + 25¢ for each payout                                                         | The same                                                                                                                    | Same           |
| Cost to build and keep   | Lower                                                                                                                | Higher: our own 2-step sign-in, all support, and the follow-up of each request                                              | Express        |
| React Native and Expo    | Same package. Stripe's sign-in opens in a secure window                                                              | Same package. The window can be switched off                                                                                | None, a little |
| Look and feel            | The form has our colors and fonts. One step before it is Stripe's sign-in, with our name, color and icon             | The same form, without the sign-in step                                                                                     | None           |
| Change later             | Not possible for an existing account                                                                                 | Not possible for an existing account                                                                                        | Same           |

Stripe's own table calls Express work "low" and the fully own version "significantly higher", and says it
fits companies "with significant engineering resources".

**When to look again:** many students stop exactly at the sign-in window. We measure it: started, sign-in opened,
sign-in done, finished.

### If we change later

The dashboard type of an account is permanent. The API answered: "You cannot change dashboard via API once it
has been set." Changing means a **new** Stripe account for each seller, and each seller verifies again. To keep
that possible:

- `app.payout_accounts` saves the type with each account, and a student can have an old and a new one.
- The rest of the code asks `app.earning_status`, never "is this Express?".
- Money in the old account is paid out before it is closed.

## What stays inside BARTR with Express

The student does not leave BARTR and does not read Stripe's website:

1. Our own screen says why, what to have ready, and that Stripe checks the details.
2. Stripe's sign-in opens in a secure window **over** the app, with our name, color and icon. A phone number and a code.
3. `ConnectAccountOnboarding` shows the questions inside the app, with our colors. Stripe updates it when rules change.
4. Closing it is not an answer. We read the account again and show the real state.
5. If one thing is missing later, we open **only that question** (`collectionOptions` with `only`).

We cannot draw the questions ourselves. Our Figma screens show their order and our colors. The exact text, the order and the
number of steps come from Stripe, so the [phone test](express-device-test.md) decides if "4 steps" and "about 5 minutes" are true.
How long the check takes, and what we do while it runs: [every Stripe case](stripe-cases.md#how-long-the-check-takes).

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
  borrow, swap without cash and give away."
- BARTR does not give advice about visas or taxes. The screen names the school's international office.

## What our tests prove

Scripts cannot finish the Express form. So some tests use a **stand-in**: the other account type (`none`), which a script can
fill in. A stand-in result is a good sign for Express, not a proof.

| We know                                                                                    | Tested with                    |
| ------------------------------------------------------------------------------------------ | ------------------------------ |
| A buyer can pay before the seller has any setup, and Stripe refuses to pay that seller     | Express, not finished          |
| The first questions do not include a birthday or an SSN                                    | Express, not finished          |
| Our server gets a secret to open the form and the banner                                   | Express, not finished          |
| After the form was opened, our server cannot accept terms, write an SSN or change the type | Express, not finished          |
| A seller can be `active` while a birthday and SSN are still open                           | Stand-in                       |
| The seller's part can be taken back, and the buyer refunded                                | Stand-in                       |
| After a withdrawal of $20, the buyer still gets the full $25, and the seller owes $20      | Stand-in                       |
| A closed bank account returns the payout with a reason                                     | Stand-in                       |
| **Not proven:** a finished Express seller, on any phone                                    | [Plan](express-device-test.md) |
| **Not proven:** what Stripe asks in real life                                              | The account is not activated   |

The sandbox is softer than real life. Stripe says so, and we saw it: a hold that should last less than 5 days on Visa showed
7 days.

Before the first real seller, a person does this:

1. Finish the [phone test](express-device-test.md).
2. Activate the Stripe account with the company details and finish the Connect platform profile.
3. Ask Stripe the questions below, in writing.
4. One team member becomes the first live seller. Compare `requirements.entries` with this page.

## Questions for Stripe

1. For `express`, `recipient`, United States, individual, separate charges and transfers: which details are
   required in live mode, and when?
2. Can a student who lives in the US, and has no SSN and no ITIN, be paid? With which document?
3. Do you approve a campus marketplace for used clothes with loans of up to 72 hours? May we use a card hold, one new hold, and a
   later charge of a saved card for damage or loss? Which business category is right?
4. Which pages of the React Native package are supported for Express sellers? Is account management one of them?
5. Can we use "funds segregation", so student money is separate from BARTR's money?
6. A withdrawal has a small cost. May we take it by reversing a part of an older transfer of the same seller?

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
