/** Figma 16.24, 16.25 and 16.26. A lawyer has not read them yet. Change Figma and docs/policies together. */
type Policy = {
  readonly title: string;
  readonly short: readonly string[];
  readonly parts: readonly { readonly title: string; readonly text: string }[];
};

export const policies = {
  terms: {
    title: 'Terms of Service',
    short: [
      'You exchange with another student, not with BARTR.',
      'You are 18 or older and use your own school email.',
      'Please be honest, meet in public and pay only in the app.',
    ],
    parts: [
      {
        title: '1. Who may use BARTR',
        text: 'You are 18 or older, you have a working CSULB student email, and you have one account. The information in your account is accurate.',
      },
      {
        title: '2. What BARTR does',
        text: 'We show listings, help you to plan a meetup, arrange payments through our partner Stripe and review reports.',
      },
      {
        title: '3. What BARTR does not do',
        text: 'We do not own, inspect, clean or store items, and we are not a party to your agreement. We are not part of any university.',
      },
      {
        title: '4. Your listings',
        text: 'You own the item and the photos. AI may prepare a draft, but you are responsible for what you publish. You allow us to show your photos in BARTR for as long as the listing exists.',
      },
      {
        title: '5. Your agreement with the other student',
        text: 'An accepted offer is a promise. The rules for refunds, swaps, loans and gifts apply. Ownership changes when the code is confirmed. In a loan, the lender remains the owner.',
      },
      {
        title: '6. Payments',
        text: 'Sellers and lenders appoint BARTR and its payment partner to receive payments for them. When you pay in the app, you have paid the other student.',
      },
      {
        title: '7. Conduct and safety',
        text: 'Threats, discrimination, harassment, payments outside BARTR and prohibited items are not allowed.',
      },
      {
        title: '8. If we limit an account',
        text: 'We give you the reason, unless the law prevents it. You may ask another person to review the decision.',
      },
      {
        title: '9. Ending your account',
        text: 'You may delete your account at any time in Settings. Open exchanges must be completed or cancelled first.',
      },
      {
        title: '10. Changes',
        text: 'We inform you before the Terms change. If you do not agree, you may close your account free of charge.',
      },
    ],
  },
  guidelines: {
    title: 'Community Guidelines',
    short: [
      'Please be respectful, honest and on time.',
      'Meet in public places on campus.',
      'Pay and communicate only in BARTR.',
    ],
    parts: [
      {
        title: 'Respect',
        text: 'We do not accept threats, hate, discrimination, sexual messages or repeated contact after a refusal.',
      },
      {
        title: 'Honesty',
        text: 'Show the real item and every mark. Reviews must describe a real exchange. You may not offer money or items for a positive review.',
      },
      {
        title: 'Safety',
        text: 'Daytime is recommended. Share your plan with someone you trust, and check the item before you confirm the code.',
      },
      {
        title: 'Reliability',
        text: 'Please inform the other student early if you are late or cannot come. Three missed meetups may pause your account.',
      },
      {
        title: 'After a report',
        text: 'A member of our team reads every report. We may hide an item, send a reminder, or pause or close an account. You may ask for a second review.',
      },
      {
        title: 'Reviews',
        text: 'We publish positive and negative reviews equally. We remove a review only if it breaks these guidelines.',
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    short: [
      'We collect only what BARTR needs.',
      'We do not sell or share your data for advertising.',
      'You can see, correct, download or delete your data.',
    ],
    parts: [
      {
        title: '1. What we collect',
        text: 'From you: full name, preferred name, username, school email, optional photo, about text, sizes, measurements, style, availability, items, messages, reviews and reports.\n\nAutomatically: device type, app version, error reports and security records.\n\nWith your permission: approximate location, photos, camera and notifications.',
      },
      {
        title: '2. Why we use it',
        text: 'To create your account, show listings, suggest sizes, styles, places and times, process payments, prevent misuse, answer reports and follow the law.',
      },
      {
        title: '3. Who can see it',
        text: 'Verified students see your preferred name, username, photo, style, items and reviews. Guests see only items. Only the two students in an exchange see its details. Your full name, email, sizes and location are never shown.',
      },
      {
        title: '4. Location',
        text: 'We use your approximate location on your phone to sort public campus places. We do not store it on our servers.',
      },
      {
        title: '5. Artificial intelligence',
        text: 'If you agree, we send item photos without hidden location data to our AI partner to prepare a draft. We do not send your name, email or messages.',
      },
      {
        title: '6. Companies that help us',
        text: 'Hosting, payments (Stripe), email, notifications and AI. They may use your data only to provide their service.',
      },
      {
        title: '7. How long we keep it',
        text: 'Account data until you delete it. Payment records and safety reports for the period that the law requires. Download files for 7 days.',
      },
      {
        title: '8. Your rights',
        text: 'You may know, access, correct, delete and limit the use of your data, and you will not be treated differently. We confirm a request within 10 business days and complete it within 45 days.',
      },
      {
        title: '9. Browser signals',
        text: 'Our website respects “Do Not Track” and Global Privacy Control. It uses no advertising cookies.',
      },
      {
        title: '10. Age',
        text: 'BARTR is only for people who are 18 or older. If your app store shares an age range, we use it only to follow the law.',
      },
    ],
  },
} as const satisfies Record<string, Policy>;

export type PolicyId = keyof typeof policies;
export const isPolicy = (id: string): id is PolicyId => Object.hasOwn(policies, id);
