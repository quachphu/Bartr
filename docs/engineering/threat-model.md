# What could go wrong, and what stops it

Read this before you touch sign-in, permissions, money, photos or messages. One line is one danger.
"Built" means that a test fails when the wall is missing.

## Who might do it

A curious student, a cheater in a deal, someone who stole a phone or an email account, a robot, a bad package, and we
ourselves by mistake.

## What we protect

| Level        | Examples                                                          | Who may see it                |
| ------------ | ----------------------------------------------------------------- | ----------------------------- |
| Public       | Item, price, photos                                               | Everyone                      |
| Campus       | Preferred name, username, reviews                                 | Verified students of a campus |
| Private      | Messages, meetup place and time                                   | The two people in the deal    |
| Restricted   | School email, the answer "18 or older", full name, sizes          | Only the student and BARTR    |
| Never stored | Card number, SSN, ID photo, birthday, face scan, precise location | Nobody                        |

## Dangers

| Danger                                                            | Wall                                                                                                                                                                                                                  | State                               |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| A student reads or changes the row of another                     | Tables are closed. Only functions in `api`, and each checks `auth.uid()`                                                                                                                                              | Built, per function                 |
| A new table or function is open by mistake                        | `app.security_problems()` must be empty                                                                                                                                                                               | Built                               |
| A private key is inside an app or in Git                          | Lint rule, file guard at commit, GitHub secret scan                                                                                                                                                                   | Built                               |
| Claude reads `.env` or changes the hosted project                 | Denied in `.claude/settings.json` and by the command guard                                                                                                                                                            | Built                               |
| Someone who is not a student joins                                | Only email endings of an open campus. The sign-in hook and `join_v1` both check it                                                                                                                                    | Built. The hook must be switched on |
| Someone guesses the code                                          | 10 minutes, one use, and a limit per network address. Supabase does not count tries per code, so a large attack from many addresses is **not** fully stopped. Before launch: a robot check (CAPTCHA) or a longer code | Partly                              |
| Someone finds out who has an account                              | Login always sends a code. "No account yet" is shown only after the right code                                                                                                                                        | Built                               |
| The same request arrives twice                                    | Idempotency key on every function that changes something                                                                                                                                                              | Built, per function                 |
| Two students take the same item                                   | Row lock and a unique index: an item is in one open exchange only                                                                                                                                                     | Built                               |
| Somebody guesses the code of an exchange                          | Six numbers, one minute, five tries, only between these two students, and only after the check. The database keeps a hash, never the code                                                                             | Built                               |
| Somebody else sees the photos of a meetup                         | A private storage. Our server checks that the student is one of the two, and makes a link that ends after 10 minutes                                                                                                  | Built                               |
| A student learns that the other one felt unsafe or blocked them   | The other student reads only "This exchange has ended"                                                                                                                                                                | Built                               |
| A student reads the timetable of another                          | The server sends only the times that suit both                                                                                                                                                                        | Built                               |
| Somebody writes to students who did not ask for it                | A chat is always about an item of the other student. Limits for new chats and messages per day. A block closes the chat for both, and nobody learns who did it                                                        | Built                               |
| Insults in messages and reviews                                   | A list of refused words in `app.refused_words`, which a person fills. It is not in Git. Every message can be reported                                                                                                 | Built, list empty                   |
| A bad review as an answer to a bad review                         | Both become visible together, or after 7 days. Then nobody can write one any more, and nobody can change one                                                                                                          | Built                               |
| Somebody uses reports to harm another student                     | Only different students count, never guests. 3 reports hide an item until a person looks. A limit per day, and one for all guests together                                                                            | Built, numbers are proposals        |
| A student learns who reported them                                | The other student never sees a report. In a problem with an exchange they see it, because both are heard, but never the answer "I do not feel safe"                                                                   | Built                               |
| A paused student goes around the pause                            | One wall in the database before every new item, offer and chat, not in the app                                                                                                                                        | Built                               |
| Proof disappears before our team looks                            | An item with a report cannot be changed or removed, and its photos stay                                                                                                                                               | Built                               |
| Somebody with an open phone deletes the account                   | A new code from the school email is necessary, and our server checks it                                                                                                                                               | Built                               |
| A student deletes the account to escape a report or a pause       | A report keeps a copy of what was reported. A paused email stays paused; we keep a fingerprint of it, not the email. The privacy policy must name both                                                                | Built, policy open                  |
| A fake message from "Stripe"                                      | Signature check, inbox table, no work without both                                                                                                                                                                    | Built                               |
| A price is changed on the phone                                   | The phone sends only what it wants. The database decides the price                                                                                                                                                    | Part 5                              |
| A photo hides where somebody lives                                | The server keeps only the picture itself and removes everything else. The phone makes a new small picture before it sends one                                                                                         | Built                               |
| Text inside a photo gives orders to the AI                        | The AI only fills a fixed form. Our server empties every answer that is not in our lists, and the student confirms it                                                                                                 | Built                               |
| The AI or the storage becomes very expensive                      | A limit per student and one for all students together, in `app.limits`, and the switch `ai_drafts`. A person also sets a monthly limit at the AI company                                                              | Built, except the monthly limit     |
| A photo stays online after the listing is gone                    | Photos of removed items, deleted accounts and unused photos are deleted when the next photo arrives. Copies near the students end after one day                                                                       | Built                               |
| Photos of a finished exchange stay forever                        | **Decision:** how long we keep them. Until then nothing deletes them                                                                                                                                                  | Open                                |
| Another person uses the same phone                                | Logging out deletes all drafts and their photos from the phone. The question before it says so                                                                                                                        | Built                               |
| A stolen phone shows private data                                 | The session is in the secure storage of the phone. "Log out on all devices" ends the other ones within one hour                                                                                                       | Built                               |
| A bad package                                                     | Only versions at least 7 days old, no install scripts, a check of new packages on every change                                                                                                                        | Built                               |
| The website shows a harmful frame or leaks to others              | Browser rules in `next.config.ts`. The Google form loads only after a tap                                                                                                                                             | Built                               |
| Somebody floods the contact form, or looks for who has an account | Limits for everybody together and for one address, a hidden field for programs, and the same answer for every email address. The website's own server sends the forms, with the public key only                       | Built                               |

## When it happens anyway

1. Close the switch (`paid_deals`, `borrowing`, `new_sellers`) or the function. Do this first.
2. Change the key that leaked. A deleted key in Git is still a leaked key.
3. Write down what was seen, by whom, and since when. Tell the team at once.
4. Add the test that would have found it.

People outside BARTR report a problem through the contact page of the website.
