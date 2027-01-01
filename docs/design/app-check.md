# App check

The result of the [UX checklist](ux-checklist.md) for the real app, not for Figma. State: part 1 of the
[build plan](../engineering/build-plan.md), 61 Figma screens with 31 addresses in the app.

- **Computer**: a test does it on every pull request.
- **Eye**: Claude looked at every picture, and put 15 of them next to Figma. A person still has to do it.
- **Open**: not checked yet. Nobody may call it done.

Repeat it after every part: `PICTURES=<folder> npm run test:app` walks all paths and saves a picture of each screen.

## The 22 points

| #   | Point                                    | How it is checked                                                                            | Result                                                        |
| --- | ---------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| 1   | The title says where I am                | Eye. Computer: a screen has one main heading                                                 | Pass                                                          |
| 2   | One question on one screen, with why     | Eye                                                                                          | Pass                                                          |
| 3   | Words that a new student knows           | Eye                                                                                          | Open. Ask five students who did not build BARTR               |
| 4   | The price shows who pays and who gets it | Computer: the tour takes prices from the database                                            | Pass in the tour. No real prices yet                          |
| 5   | Back goes one step, nothing is lost      | Computer: forward and back in the tour and when joining                                      | Pass. Open: the Android back button and the iPhone edge swipe |
| 6   | Everything that looks tappable works     | Computer: a lint rule stops empty buttons. Each Figma button is in the app or has a reason   | Pass                                                          |
| 7   | Coming back from Stripe or the camera    | -                                                                                            | Not built yet                                                 |
| 8   | What still works is shown                | Computer: another school, under 18, no account, closed campus                                | Pass                                                          |
| 9   | Loading                                  | Eye                                                                                          | Open. There is a sign, but no words after a few seconds       |
| 10  | Empty                                    | Computer and eye: Home, and a profile without answers                                        | Pass                                                          |
| 11  | Error with one way forward               | Computer: wrong, old and fifth code, taken name, unknown address                             | Pass                                                          |
| 12  | No connection                            | Computer: the connection stops and comes back                                                | Pass for joining. Open: a phone that loses it inside a step   |
| 13  | Pressed twice                            | Computer: a waiting button does nothing, and the database creates an account only once       | Pass                                                          |
| 14  | Before "Pay"                             | -                                                                                            | Not built yet                                                 |
| 15  | Before "Sell" and "Lend"                 | Computer: the tour explains it when payments are on                                          | Pass in the tour                                              |
| 16  | "Started" is not "done"                  | -                                                                                            | Not built yet                                                 |
| 17  | The end of the card hold                 | -                                                                                            | Not built yet                                                 |
| 18  | No promise, late fee or extension        | Computer: a search for forbidden words                                                       | Pass                                                          |
| 19  | Good with borrowing switched off         | Computer: both settings, in the same test                                                    | Pass                                                          |
| 20  | Contrast 4.5:1, touch size 48            | Computer: contrast and size on every screen of the paths                                     | Pass                                                          |
| 21  | Large text, dark, small phone            | Computer: 320 x 568 in dark, nothing wider than the screen. Large text: only the main button | Open: largest text on a real phone                            |
| 22  | Screen readers                           | Computer: every button has a name and a role                                                 | Open: VoiceOver and TalkBack by a person                      |

## The paths

Each one runs in Chrome at two phone sizes, in light and dark, with a practice backend that uses the real database code.

| Path                                                                                | Result |
| ----------------------------------------------------------------------------------- | ------ |
| First opening, tour, each step back and forward, wrong and right practice answer    | Pass   |
| Look around as a guest, Home, Profile, help, each document, under 18, and back      | Pass   |
| Age, school email, code, name, username, documents, promises, all preferences, Home | Pass   |
| Close the app and open it again: Home, without a second tour                        | Pass   |
| Log in without an account, and create one with the same email                       | Pass   |
| Stop before the promises, come back, finish                                         | Pass   |
| Log out: the question, stay, then really log out                                    | Pass   |
| No connection when asking for a code, then the connection is back                   | Pass   |
| An address that does not exist                                                      | Pass   |
| With payments and borrowing on: all eight steps of the tour, with prices            | Pass   |

## What the app does differently from Figma, on purpose

| Where                                                     | Difference                                                            | Reason                                                                                 |
| --------------------------------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Tour and first screen                                     | Without payments the app speaks only about swapping and giving away   | Apple does not accept promises about features that are switched off                    |
| No account (1.38)                                         | Shown after the right code, not before                                | Before it, anybody could find out who has an account                                   |
| Promises, no account, first preference (1.07, 1.38, 1.08) | No Back. Each one has a second button instead                         | The code is used up, or the account exists already. Back would lead to a finished step |
| Your data, in six places                                  | "in your profile" instead of "in Settings" or "in Help"               | The settings and the help center come later                                            |
| Home                                                      | No search, filters or items. It says that BARTR is new at this campus | Items come with part 2. We never show invented items                                   |
| Shoe sizes                                                | EU and UK sizes too                                                   | International students know these                                                      |
| Joining                                                   | No photo, location or notification questions                          | We ask only when the app uses it                                                       |
| Terms, privacy, guideline                                 | A note says that they are drafts                                      | A lawyer has not read them. Nobody can join before they are published                  |

The full list of buttons that wait for a later part, each with its reason, is in `tools/design/built-screens.json`.

## Before the first real student

- [ ] Walk all paths on a real iPhone and a real Android phone, with the largest text and a screen reader.
- [ ] Words on a loading screen after a few seconds (point 9).
- [ ] Delete an account inside the app. Apple and Google require it.
- [ ] Final texts for the three documents.
- [ ] Five students who did not build BARTR join without help.
