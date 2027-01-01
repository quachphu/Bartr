# Test the real earnings setup on real phones

Our scripts cannot finish Stripe's Express form. Only a person on a phone can. This test closes that gap. Nobody has done
it yet, and **no selling code is finished before it passes**.

## What we need

| Part       | iPhone                                                                                      | Android                                          |
| ---------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Phone      | A real iPhone with a cable, developer mode on                                               | A real Android phone with a cable, USB debugging |
| Build      | `npx expo run:ios --device`                                                                 | `npx expo run:android --device`                  |
| Account    | A free Apple ID is enough for a local build. Apple Pay and TestFlight need the paid account | None                                             |
| First step | `npx expo install expo-dev-client`                                                          | The same                                         |

It must be our **development build**. Expo Go does not contain Stripe's part, and a simulator does not prove the
sign-in window, the camera or the text message.

Use the Stripe sandbox and made-up people only: text code `000-000`, birthday `1901-01-01`, last four digits `0000`, and
Stripe's test bank. Never type a real number.

## The test, once on each phone

| #   | Do this                                                               | It passes when                                                                      |
| --- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| 1   | Tap "Begin" twice, fast                                               | One Stripe account exists, not two                                                  |
| 2   | Finish Stripe's sign-in and the whole form                            | BARTR shows "Ready to earn" only after Stripe's event, not because the form closed  |
| 3   | Write down what the form asks, in order, with pictures                | We know if birthday and SSN are asked at the start, with `fields: 'eventually_due'` |
| 4   | Read the account with our key afterwards                              | We know exactly which fields Stripe lets an Express platform see                    |
| 5   | Close the form in the middle. Open it again                           | It continues. The listing draft is still there                                      |
| 6   | Close the sign-in window. Try a wrong code                            | The student is back in BARTR with a clear next step                                 |
| 7   | Birthday `1900-01-01`, then ID number `111111111`                     | The app shows "Being checked" or "Action needed", never "Ready to earn"             |
| 8   | Lose the connection in the form. Call the phone. Lock it              | Nothing is lost                                                                     |
| 9   | Open the banner part when Stripe needs something                      | It loads on both phones                                                             |
| 10  | Our API changes the payout schedule and makes a payout                | It works for a **finished Express** seller. We proved it only for another type      |
| 11  | Take a transfer back after the payout, then refund the buyer          | We write down if Stripe accepts it, and the seller's balance                        |
| 12  | Change the bank account. Open the tax page                            | The tax page opens in the phone's browser                                           |
| 13  | Measure the time from "Begin" to "Being checked", and count the steps | We know if "about 5 minutes" and "4 steps" are true. If not, we change the words    |
| 14  | Ask three students who did not build BARTR to do it                   | We know who stops at Stripe's sign-in, and why                                      |
| 15  | Large text, dark mode, VoiceOver and TalkBack                         | Every step can be read and used                                                     |

For each phone we save: model, system version, app build, date, tester, and a picture of each step. The result goes into
this file. One failed line blocks the selling part.

## Then, before real students

The sandbox is softer than real life. When the company's Stripe account is active, one team member becomes the first live
seller with their own details. We compare what Stripe asked with [seller accounts](seller-accounts.md).

Source: [Expo: create a development build](https://docs.expo.dev/develop/development-builds/create-a-build/),
[Stripe: test accounts](https://docs.stripe.com/connect/testing)
