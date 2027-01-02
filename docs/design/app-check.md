# App check

The result of the [UX checklist](ux-checklist.md) for the real app, not for Figma. State: parts 1 to 3 of the
[build plan](../engineering/build-plan.md).

- **Computer**: a test does it on every pull request.
- **Eye**: Claude looked at every picture, and put 15 of them next to Figma. A person still has to do it.
- **Open**: not checked yet. Nobody may call it done.

Repeat it after every part: `PICTURES=<folder> npm run test:app` walks all paths and saves a picture of each screen.

## The 22 points

| #   | Point                                    | How it is checked                                                                                         | Result                                                                                              |
| --- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| 1   | The title says where I am                | Eye. Computer: a screen has one main heading                                                              | Pass                                                                                                |
| 2   | One question on one screen, with why     | Eye                                                                                                       | Pass                                                                                                |
| 3   | Words that a new student knows           | Eye                                                                                                       | Open. Ask five students who did not build BARTR                                                     |
| 4   | The price shows who pays and who gets it | Computer: the tour takes prices from the database                                                         | Pass in the tour. No real prices yet                                                                |
| 5   | Back goes one step, nothing is lost      | Computer: forward and back in the tour and when joining                                                   | Pass. Open: the Android back button and the iPhone edge swipe                                       |
| 6   | Everything that looks tappable works     | Computer: a lint rule stops empty buttons. Each Figma button is in the app or has a reason                | Pass                                                                                                |
| 7   | Coming back from Stripe or the camera    | Computer: a test camera, a refused camera, and photos from the library                                    | Pass for the camera in Chrome. Open: a real camera                                                  |
| 8   | What still works is shown                | Computer: another school, under 18, no account, closed campus                                             | Pass                                                                                                |
| 9   | Loading                                  | Eye. Computer: AI reading                                                                                 | Pass for AI: after 12 seconds the screen offers to wait or to continue by hand. Open: other screens |
| 10  | Empty                                    | Computer and eye: Home, free items, My items, drafts, a profile without answers                           | Pass                                                                                                |
| 11  | Error with one way forward               | Computer: wrong, old and fifth code, taken name, unknown address, a removed item, photos without one item | Pass                                                                                                |
| 12  | No connection                            | Computer: the connection stops and comes back, also in the moment of publishing                           | Pass. Open: a real phone that loses it                                                              |
| 13  | Pressed twice                            | Computer: a waiting button does nothing. The database creates one account, and one item for one key       | Pass                                                                                                |
| 14  | Before "Pay"                             | -                                                                                                         | Not built yet                                                                                       |
| 15  | Before "Sell" and "Lend"                 | Computer: the tour explains it when payments are on                                                       | Pass in the tour                                                                                    |
| 16  | "Started" is not "done"                  | -                                                                                                         | Not built yet                                                                                       |
| 17  | The end of the card hold                 | -                                                                                                         | Not built yet                                                                                       |
| 18  | No promise, late fee or extension        | Computer: a search for forbidden words                                                                    | Pass                                                                                                |
| 19  | Good with borrowing switched off         | Computer: both settings, in the same test                                                                 | Pass                                                                                                |
| 20  | Contrast 4.5:1, touch size 48            | Computer: contrast and size on every screen of the paths                                                  | Pass                                                                                                |
| 21  | Large text, dark, small phone            | Computer: 320 x 568 in dark, nothing wider than the screen. Large text: only the main button              | Open: largest text on a real phone                                                                  |
| 22  | Screen readers                           | Computer: every button has a name and a role                                                              | Open: VoiceOver and TalkBack by a person                                                            |

## The paths

Each one runs in Chrome at two phone sizes, in light and dark, with a practice backend that uses the real database code.

| Path                                                                                                                       | Result |
| -------------------------------------------------------------------------------------------------------------------------- | ------ |
| First opening, tour, each step back and forward, wrong and right practice answer                                           | Pass   |
| Look around as a guest, Home, Profile, help, each document, under 18, and back                                             | Pass   |
| Age, school email, code, name, username, documents, promises, all preferences, Home                                        | Pass   |
| Close the app and open it again: Home, without a second tour                                                               | Pass   |
| Log in without an account, and create one with the same email                                                              | Pass   |
| Stop before the promises, come back, finish                                                                                | Pass   |
| Log out: the question, stay, then really log out                                                                           | Pass   |
| No connection when asking for a code, then the connection is back                                                          | Pass   |
| An address that does not exist                                                                                             | Pass   |
| List an item with AI: permission, three photos, check the draft, swap, preview, publish                                    | Pass   |
| List an item by hand: two photos, give away, publish, edit, change the way, pause, remove                                  | Pass   |
| No label: tips, measurements, or a size from another country                                                               | Pass   |
| The camera is refused: photos from the library                                                                             | Pass   |
| AI cannot find one item: the form by hand keeps the photos                                                                 | Pass   |
| The connection stops while publishing, then the same button works                                                          | Pass   |
| A draft waits after the app is closed, can be deleted, and leaves the phone with a logout                                  | Pass   |
| A guest sees an item without its owner. A member sees the owner. A removed item says so                                    | Pass   |
| Search, filter, sort, save an item and a search, and the alert for a new match                                             | Pass   |
| Hide an item, open the page of a student, block, unblock                                                                   | Pass   |
| A guest searches, finds nothing, and can create an account                                                                 | Pass   |
| Swap: choose, offer, accepted, plan, a new time, late, arrive, photos of both, check, a wrong code, the right code, record | Pass   |
| Give away: two requests, choose one, the listing is locked, agree to a plan, show the code, finished items                 | Pass   |
| Decline an offer, cancel with a message, show the item again, leave because of safety                                      | Pass   |
| Two students write to each other, a message fails and is sent again once, a block closes the chat                          | Pass   |
| Both write a review, and both become visible together                                                                      | Pass   |
| Report an item, a message and a private image, add a photo, read our answer                                                | Pass   |
| A problem with an exchange: both students are heard, and "I do not feel safe" stays secret                                 | Pass   |
| Help, a question to our team, a paused account and the way back                                                            | Pass   |
| A guest reports an item                                                                                                    | Pass   |
| With payments and borrowing on: all eight steps of the tour, with prices                                                   | Pass   |

## What the app does differently from Figma, on purpose

| Where                                                     | Difference                                                                                                                             | Reason                                                                                                              |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Tour and first screen                                     | Without payments the app speaks only about swapping and giving away                                                                    | Apple does not accept promises about features that are switched off                                                 |
| No account (1.38)                                         | Shown after the right code, not before                                                                                                 | Before it, anybody could find out who has an account                                                                |
| Promises, no account, first preference (1.07, 1.38, 1.08) | No Back. Each one has a second button instead                                                                                          | The code is used up, or the account exists already. Back would lead to a finished step                              |
| Your data, in six places                                  | "in your profile" instead of "in Settings" or "in Help"                                                                                | The settings and the help center come later                                                                         |
| Home                                                      | An empty campus says that BARTR is new                                                                                                 | We never show invented items                                                                                        |
| Filters, sorting (2.04, 2.05)                             | No price, no sorting by reviews. "Only my sizes" is new                                                                                | Money is switched off. At the start nearly nobody has reviews, so this order would hide new students                |
| Saved (2.07)                                              | One list, no own lists                                                                                                                 | Enough for the first version                                                                                        |
| Page of a student (3.08)                                  | No cover photo, follow or message                                                                                                      | A chat is always about an item, so it starts there. Following is not a part of the first version                    |
| Notifications (2.10)                                      | Only inside the app                                                                                                                    | Alerts on the phone need the store accounts                                                                         |
| Shoe sizes                                                | EU and UK sizes too                                                                                                                    | International students know these                                                                                   |
| Joining                                                   | No photo, location or notification questions                                                                                           | We ask only when the app uses it                                                                                    |
| Terms, privacy, guideline                                 | A note says that they are drafts                                                                                                       | A lawyer has not read them. Nobody can join before they are published                                               |
| List tab                                                  | Guests see why they need an account before they take photos. After the first answer about AI, a short page offers photos or the form   | Nobody takes photos that cannot be published, and an open draft is easy to find                                     |
| Ways to offer an item (4.07)                              | Only swap and give away                                                                                                                | Money and borrowing are switched off                                                                                |
| Size from another country (4.28)                          | The listing shows both sizes, for example "M / EU 48"                                                                                  | The label on the item and the page must say the same                                                                |
| Size without a label (4.24)                               | "Not sure" is possible, when width and length are there                                                                                | Nobody has to guess a letter                                                                                        |
| Published (4.44, 4.50)                                    | "View my listing" instead of sharing                                                                                                   | An item has no public page yet                                                                                      |
| Choose a day (7.03)                                       | A list of the possible days instead of a calendar                                                                                      | A meetup is within 7 days, so a month has mostly closed days                                                        |
| Choose a time (7.04)                                      | "Only Priya is available" is never shown                                                                                               | The timetable of another student is private. Only times that suit both are marked                                   |
| Campus map (7.01, 7.12, 8.03)                             | No drawn map. "Walking directions" opens the map app                                                                                   | A wrong drawing is worse than none. BARTR never asks for the location                                               |
| Offline at the scan (8.19)                                | The scan is not saved for later                                                                                                        | A code lives one minute. Saying that it is saved would not be true                                                  |
| Did not arrive (8.13)                                     | The exchange stays open, so both can find another day                                                                                  | A dead end would punish the student who waited                                                                      |
| Reports and forms (17.10, 17.13, 17.16)                   | Photos are added on the next page, after sending                                                                                       | A lost connection with a photo must not lose the report                                                             |
| Our answers (17.01, 17.10, 17.14)                         | They appear in the app, under "My reports", not by email. "Usually within 2 days" is from Figma                                        | There is no email service yet. **Decision:** who answers, and how fast                                              |
| Report, sent (17.14)                                      | The item is hidden for this student at once, and for everybody after 3 different students reported it                                  | One angry person must not be able to hide the items of others. **Decision:** is 3 right?                            |
| Help (17.01, 17.03)                                       | All topics on one page. Nothing about payments and borrowing                                                                           | Only what is built. It grows with the payments                                                                      |
| Account paused (18.04)                                    | No last day for a review                                                                                                               | **Decision:** the rule does not exist yet                                                                           |
| My data (16.17)                                           | The file is ready at once, in the app, not by email after 2 days                                                                       | There is no email service yet, and a private link in a mailbox is a risk                                            |
| Delete selected data (16.37)                              | Saved items are not in the list                                                                                                        | **Decision:** removing rows needs the yes of a person. Everything in the list is really gone                        |
| Devices (16.10)                                           | "Log out on all devices" instead of a list                                                                                             | The list would need data about each phone that we do not keep                                                       |
| Student check (16.03)                                     | Not built                                                                                                                              | **Decision:** the yearly check of the email and the rule after graduation                                           |
| Delete account (16.19, 16.21)                             | It says what stays and why, and no email follows                                                                                       | It must be true today. Payments and their records come with the payments                                            |
| Website: team, careers, fees                              | Not published                                                                                                                          | **Decision:** names of the team, which roles are real, and the prices. Figma says "Name to add" and "Example roles" |
| Website: press photos                                     | Only the logo, no photos to download                                                                                                   | The photos were made with AI, so a newspaper must not show them as our campus                                       |
| Website: answer times                                     | "Within two business days" is not written anywhere                                                                                     | **Decision:** who answers, and how fast                                                                             |
| Website: contact, pictures                                | No file with a message                                                                                                                 | An open upload for everybody invites abuse. We ask for a picture in our answer                                      |
| Website: contact, "A payment"                             | Not in the list of topics                                                                                                              | No student can pay yet. Add it together with payments                                                               |
| Website: message sent                                     | Says "keep your number", not "we sent a copy"                                                                                          | No email service is connected yet                                                                                   |
| Website: privacy request                                  | "We check that it is you", without a code by email                                                                                     | The same reason. Our team checks it by hand                                                                         |
| Website: Delete Account                                   | The table says what the database really does                                                                                           | Figma says "within 30 days". Ours is immediate. Payment records follow with payments                                |
| Website: help                                             | All answers on one page, no search field                                                                                               | There are few questions, and the browser can search a page                                                          |
| Leaving for safety (8.17)                                 | No promise that a member of the team writes today. The student can write to us                                                         | Nobody is on duty yet. **Decision:** who answers, and how fast                                                      |
| Cancelling (9.34, 12.30)                                  | No count of late cancellations                                                                                                         | **Decision:** the rule does not exist yet                                                                           |
| A chat (13.03, 13.07)                                     | The bar shows the item and "View your exchange". No lines such as "You both agreed on Monday". A message that failed waits for a press | The exchange shows every step itself. Nobody sends a message twice by mistake                                       |

The full list of buttons that wait for a later part, each with its reason, is in `tools/design/built-screens.json`.

## Before the first real student

- [ ] Walk all paths on a real iPhone and a real Android phone, with the largest text and a screen reader.
- [ ] Take photos with the real camera and light, also in a dark room. List one item with each way.
- [ ] Words on other loading screens after a few seconds (point 9).
- [ ] The AI draft with 100 real photos, also with missing labels. Until now only a practice answer was used.
- [ ] Delete an account inside the app. Apple and Google require it.
- [ ] Final texts for the three documents.
- [ ] Five students who did not build BARTR join without help.
