# Safety and legal plan

What could hurt students or BARTR, what we do about it, and when it must be ready.

This is research, not legal advice. A lawyer must review the policies, the way money moves and the age
rule before real students use BARTR. Laws and store rules were checked on December 27, 2026.

**Deadlines used below**

- **Design:** it changes a screen, so it is settled before we draw that screen.
- **First user:** it works before any real student's data enters the system, including test users.
- **Launch:** it works before the app is public.

## What changes the design now

1. **Show the full price everywhere.** California requires the displayed price to include every required
   fee. Showing a lower price and adding a fee at checkout is not allowed, even with a note. Item cards
   show the total. The item page explains what is inside it.
2. **Ask before AI sees a photo.** Apple requires clear information and permission before personal data
   goes to an outside AI. Saying no opens the normal form.
3. **Let anyone report an intimate photo, without an account.** Apps where people share photos and
   messages may be covered by the federal Take It Down Act. We build the form either way.
4. **Paid boosts and memberships must use Apple's in-app purchase.** Clothing payments must not. Leave
   boosts and memberships out of the first version.
5. **Never write "escrow".** Stripe says it does not provide escrow. Write: "We pay the seller after you
   both confirm the handoff."
6. **18 and older only.** The app asks Apple or Google for the age group. It never asks for a birthday.

## The first ten risks

### 1. No privacy policy

- **Rule:** California law requires a policy that is easy to find. Apple requires a link in the store
  page and inside the app, with how long data is kept and how to delete it.
- **We do:** write it from a list of the data we really collect. If a new field is not in the list, we
  do not collect it.
- **Screens:** sign-up, settings, website footer. **Ready by:** first user.

### 2. Secret keys inside the app

- **Risk:** anyone can take an app apart and read what is inside. This is true for every AI company's
  key, not only Gemini's.
- **We do:** the phone talks only to our backend, and the backend talks to the AI. Secret keys live in
  the backend's secret storage. GitHub blocks known key types from being pushed. If a key leaks, replace
  it first, then investigate.
- **Allowed in the app:** Supabase's publishable key and Stripe's publishable key. They are made to be
  public, and the first one is safe only when risk 4 is done. **Ready by:** first user.

### 3. Text messages without consent

- **Rule:** marketing texts sent with automated systems need written consent first, and people can stop
  them in any reasonable way.
- **We do:** send no text messages at all. Use push notifications and email. Promotional messages are
  off until the student turns them on, and every promotional email has an unsubscribe link.
- **Screens:** notification settings. **Ready by:** launch.

### 4. No Row Level Security

Row Level Security (RLS) is a database rule that decides which rows each person can read or change.

- **We do:** turn it on for every table, start from "nobody can read", then allow only what is needed.
  Database views use `security_invoker`, because a normal view can skip these rules. The key that
  bypasses RLS never leaves the backend.
- **Test on every code change:** student A tries to read student B's messages, deals and email, and
  must get nothing. **Ready by:** first user.

### 5. Students under 18

- **Rule:** the children's privacy law COPPA covers under 13. A newer California law, active from
  January 1, 2027, makes apps request an age group from the phone or store when the app is downloaded
  and launched.
- **We do:** 18 and older only. Save only "18 or older: yes". If the answer is under 18, no account is
  made and nothing is saved. If there is no answer, ask "Are you 18 or older?"
- **Cost of this choice:** some first-year students are 17 and must wait.
- **Screens:** age check, "not yet" screen. **Ready by:** design and first user.

### 6. No rate limits

A rate limit is the most times one person can do something in a period.

- **We do:** limit by account, device and network for email codes, AI drafts, messages, new listings,
  offers and reports. Supabase limits sign-in requests by itself, but not our own functions, so we build
  those limits.
- **Screens:** a kind "Please wait a moment" state that says when to try again. **Ready by:** first user.

### 7. Google Fonts and other outside resources

- **Risk:** in 2022 a Munich court awarded a visitor €100 because a site sent their network address to
  Google by loading a font. BARTR serves California, so the risk is low, but avoiding it is free.
- **We do:** put font files inside the app and on our own website. Every other outside service must be
  listed in the privacy policy. **Ready by:** design, when we choose the font.

### 8. No spending limits

- **We do:** three layers. Limits for each student, a daily total for AI that switches to the normal form
  when reached, and a limit at each company.
- **Know the gap:** Supabase's spend cap does not cover everything, for example computing power. When a
  limit is reached, that feature stops until the next billing month. It also does not send budget
  warnings, so we send our own.
- **Screens:** AI unavailable, fill in by hand. **Ready by:** first user.

### 9. Face scans

- **We do:** never scan faces and never ask for an ID card. A school email proves the student. A profile
  photo is optional and is never compared with anything. Stripe may ask a seller for identity details on
  Stripe's own screen, and we never see or save them. **Ready by:** design.

### 10. AI that promises something wrong

- **Example:** in 2024 a Canadian tribunal made Air Canada pay a customer because its chatbot described
  the refund rule incorrectly.
- **We do:** AI has one job, to draft a listing. It never answers questions about refunds, fees or
  safety. People write the help pages. The student checks every AI field and chooses the condition and
  price. Fields AI is unsure about stay empty.
- **Screens:** AI review with "Check this" marks. **Ready by:** design.

## Marketplace risks

| Risk                      | What we build                                                                                                    | Ready by   |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------- | ---------- |
| Payment fraud             | Stripe handles cards and fraud checks. New accounts start with lower limits. Payouts wait for the handoff        | First user |
| Fake QR code              | The code works once, for one deal and two people, and expires quickly. The backend checks it. A screenshot fails | Design     |
| Phone with no signal      | The scan waits and the screen says "Not confirmed yet". It never shows a false success                           | Design     |
| Double charge or refund   | Every payment request has a unique ID, and the database allows one full refund for each deal                     | First user |
| Stolen or fake clothing   | Clear prohibited list, report reason, item hidden during review, record of who listed it                         | Design     |
| Harassment in messages    | Block and report in every chat. Chat opens only about an item. A person reviews reports                          | Design     |
| Unsafe meetups            | Public campus places only, daytime suggested, share the plan with a friend, cancel without penalty if unsafe     | Design     |
| Borrowed item damaged     | Photos before and after, agreed value, card hold shown before the request, time limit to report                  | Design     |
| Late return               | Reminders before the date, clear late rule, then a review by our team                                            | Design     |
| Wrong AI listing          | See risk 10. The buyer can report "not as described" at the handoff                                              | Design     |
| Location hidden in photos | Phone removes it before upload, and the backend checks again                                                     | First user |
| Unsafe code packages      | Exact versions saved, automatic checks, update alerts turned on, few packages                                    | First user |
| Data loss                 | Daily backup, a second copy at another company, and a practice restore before launch                             | First user |
| Data leak                 | Written plan of who does what. California gives 30 days to tell people when certain data leaks                   | First user |

## Policy documents

First drafts are in [docs/policies](../policies/README.md). They are not in force.

Students do not read eleven documents, so each one starts with a short plain summary. The rule also
appears on the screen where it matters. For example, the late rule is shown next to the borrow dates.

| Document                  | Main content                                                            | Where a student meets it     | Ready by      |
| ------------------------- | ----------------------------------------------------------------------- | ---------------------------- | ------------- |
| Privacy Policy            | Data, reasons, companies that receive it, time kept, how to delete      | Sign-up, settings, website   | First user    |
| Terms of Service          | 18+, who can join, what BARTR does and does not do                      | Sign-up, settings, website   | First user    |
| Community Guidelines      | Respect, no-shows, scams, what happens after a report                   | Sign-up, report screen       | First user    |
| Marketplace Policy        | What can be listed. No used underwear, fakes, stolen or recalled items  | Listing form, report screen  | First user    |
| Buyer Protection          | What is covered, until when, what is not                                | Checkout, handoff, get help  | First payment |
| Refunds and Cancellation  | Who can cancel, when money returns                                      | Checkout, deal page          | First payment |
| Borrowing and Damage      | Card hold, late, damaged and lost items                                 | Borrow request, return       | First borrow  |
| Fees                      | Every fee with an example                                               | Item page, withdraw, website | First payment |
| Account and Data Deletion | How to delete, what stays and why                                       | Settings, public web page    | First user    |
| Copyright and Takedown    | How to report copied photos. Name an agent at the U.S. Copyright Office | Report screen, website       | Launch        |
| SMS Consent               | Not needed while we send no texts                                       | None                         | Only if added |

**Three things to add to that list**

- **AI notice:** what is sent, to which company, why, and how to say no. It appears before the first AI use.
- **Intimate image removal:** a public form that works without an account and gives a report number. If
  the law covers BARTR, a valid request must be completed within 48 hours, including known copies.
- **Incident plan:** a private document for the team, not for students.

## Questions for the lawyer

1. Can BARTR hold and release money this way with Stripe, or does it need a licence?
2. Is the 18+ rule fair and correct, together with the age signal?
3. How do the card hold, late and damage rules have to be written, and does a paid borrow count as a rental?
4. Does the Take It Down Act cover BARTR?
5. Are the times we keep data correct?
6. Does the full-price rule apply to every place a price appears, such as swaps with extra cash?

Also ask the university before using its name in promotion, or its logo anywhere. The app must not look
like an official university service.

## Sources

- California: [privacy policy](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=BPC&sectionNum=22575),
  [full price](https://oag.ca.gov/hiddenfees),
  [age signal](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CIV&sectionNum=1798.501.),
  [data leak notice](https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202520260SB446)
- Federal: [text messages](https://www.ecfr.gov/current/title-47/part-64/section-64.1200),
  [Take It Down Act](https://www.ftc.gov/business-guidance/resources/complying-take-it-down-act),
  [copyright agent](https://www.copyright.gov/dmca-directory/faq.html)
- Stores: [Apple review rules](https://developer.apple.com/app-store/review/guidelines/) (1.2, 3.1.3, 5.1.1, 5.1.2),
  [Google account deletion](https://support.google.com/googleplay/android-developer/answer/13327111),
  [Google testing rule](https://support.google.com/googleplay/android-developer/answer/14151465)
- Services: [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security),
  [Supabase spend cap](https://supabase.com/docs/guides/platform/cost-control),
  [Supabase sign-in limits](https://supabase.com/docs/guides/auth/rate-limits),
  [Stripe payouts and escrow](https://docs.stripe.com/connect/manual-payouts),
  [Stripe repeated requests](https://docs.stripe.com/api/idempotent_requests),
  [Gemini keys](https://ai.google.dev/gemini-api/docs/api-key)
- Cases: [Google Fonts, Munich](https://www.gesetze-bayern.de/Content/Document/Y-300-Z-GRURRS-B-2022-N-612),
  [Air Canada chatbot](https://decisions.civilresolutionbc.ca/crt/crtd/en/525448/1/document.do)
