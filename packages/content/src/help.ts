type Answer = { readonly question: string; readonly text: readonly string[] };
/** The names of the switches in the database. */
type Switch = 'paid_deals' | 'borrowing';
type Topic = {
  readonly title: string;
  /** Hidden until this part of BARTR is switched on. */
  readonly needs?: Switch;
  readonly answers: Readonly<Record<string, Answer>>;
};

/** Help in the app. Only what is built today. */
export const helpTopics: readonly Topic[] = [
  {
    title: 'Swapping and giving away',
    answers: {
      swap: {
        question: 'How does a swap work?',
        text: [
          'Open an item and select “Swap for this item”. Choose what you offer from your own listings.',
          'The owner has 48 hours to answer. When the owner agrees, you plan a meetup on campus, check both items, and confirm with one code.',
        ],
      },
      gift: {
        question: 'How do I receive a free item?',
        text: [
          'Open a free item, select “Request this item”, and say when you can meet.',
          'The owner chooses one student. The order of the requests does not matter.',
        ],
      },
      cost: {
        question: 'Does it cost anything?',
        text: ['Swapping without cash and giving away are free. There is nothing to pay.'],
      },
      'not-as-described': {
        question: 'What if the item is not as described?',
        text: [
          'Please check the item before you scan the code. The code completes the exchange.',
          'If something is different, say so at the check, before the code. All items stay with their owners.',
          'If you notice it later, open the exchange and select “Report a problem”. Our team listens to both of you.',
        ],
      },
    },
  },
  {
    title: 'Buying and selling',
    needs: 'paid_deals',
    answers: {
      price: {
        question: 'What do I pay when I buy?',
        text: [
          'Every price already includes our service fee. Select the price to see its parts.',
          'You pay only if the seller accepts your offer and you meet.',
        ],
      },
      'card-hold': {
        question: 'How does a card hold work?',
        text: [
          'Your bank sets the amount aside, but nobody receives it. It can look like a payment in your bank app.',
          'When you buy an item, you are charged only after you both confirm the code at the meetup.',
          'If the meetup does not take place, the hold ends. Your bank may show it a few days longer.',
        ],
      },
      'payment-time': {
        question: 'When will I receive my payment?',
        text: [
          'You see it in your earnings about 2 business days after the meetup, if no problem is reported.',
          'After that, you decide when to withdraw it to your bank. You see the cost of a withdrawal before you confirm it.',
        ],
      },
    },
  },
  {
    title: 'Borrowing and lending',
    needs: 'borrowing',
    answers: {
      borrow: {
        question: 'How does borrowing work?',
        text: [
          'Open an item, select “Choose dates”, and send your request. A loan is at most 72 hours long and cannot be extended.',
          'At the pickup, you take photos together. Then you confirm the payment and a card hold of the item value. The hold is not a charge.',
          'The card hold ends when the lender accepts the return, or 48 hours after it when nobody reports damage.',
        ],
      },
      'return-late': {
        question: 'What if I return an item late?',
        text: [
          'Please write to the lender and return it as soon as possible. There is no fee for a late return.',
          'After 24 hours, we open a missing item case. You can borrow again after the item is back.',
        ],
      },
      damage: {
        question: 'What if a borrowed item is damaged or lost?',
        text: [
          'Please open your loan and select “Report damage or loss”. Telling us early helps both of you.',
          'After the return, the lender has 48 hours to report damage. The borrower then has 24 hours to answer.',
          'You can agree on a fair amount together. If you do not agree, a person in our team decides. It is never more than the item value.',
          'Each of you can ask for one more review within 3 days.',
        ],
      },
      'inspect-later': {
        question: 'What does “Inspect later” mean?',
        text: [
          'The lender looks at the item at home, for up to 48 hours. The card hold stays active until then.',
          'After “Accept and complete”, damage can no longer be reported.',
        ],
      },
    },
  },
  {
    title: 'Meeting on campus',
    answers: {
      places: {
        question: 'Where can we meet?',
        text: [
          'Only at public places on campus that our team approved. You choose one from the list, and the other student must agree.',
          'BARTR never asks for your location.',
        ],
      },
      code: {
        question: 'How does the code work?',
        text: [
          'One of you shows a code, and the other one scans it or types the six numbers.',
          'It works once, for one minute, and only between the two of you.',
        ],
      },
      late: {
        question: 'What if I am late?',
        text: [
          'Open the exchange on the day of the meetup and select “I will be late”. The other student is told at once.',
        ],
      },
      missed: {
        question: 'What if the other student does not arrive?',
        text: [
          'After 15 minutes, you can say so in the exchange and leave. You did nothing wrong.',
          'The exchange stays open, so you can suggest another day or end it.',
        ],
      },
      cancel: {
        question: 'Can I cancel?',
        text: [
          'Yes, at any time before the code. Open the exchange and select the last row. We tell the other student politely.',
          'If you feel unsafe, leave first. You do not need a reason.',
        ],
      },
    },
  },
  {
    title: 'Reports and safety',
    answers: {
      report: {
        question: 'How do I report an item or a student?',
        text: [
          'Open the item, the student or the chat. Select the three dots at the top, and then Report.',
          'We never tell anybody who sent a report.',
        ],
      },
      block: {
        question: 'How do I block a student?',
        text: [
          'Open the page of the student or the chat. Select the three dots at the top, and then Block.',
          'You do not see each other any more, and your chat and your open exchanges end. Nobody is told that you blocked them.',
        ],
      },
    },
  },
  {
    title: 'Account and privacy',
    answers: {
      join: {
        question: 'Who can join?',
        text: [
          'Students of a campus that is open, who are 18 or older and have a school email.',
          'Everybody else can look around as a guest.',
        ],
      },
      visible: {
        question: 'What can others see about me?',
        text: [
          'Verified students see your preferred name, your username, your items and your reviews. Guests see only the items.',
          'Nobody sees your full name, your school email, your sizes or your free times.',
        ],
      },
    },
  },
];

export const answerOf = (id: string): Answer | undefined =>
  helpTopics.map(({ answers }) => answers[id]).find(Boolean);

const plain = (words: string) => words.toLowerCase().trim();
/** Every word of the search must be somewhere in the question or the answer. */
export function findAnswers(
  search: string,
  switches: Readonly<Record<Switch, boolean>>,
): readonly Topic[] {
  const words = plain(search).split(/\s+/).filter(Boolean);
  return helpTopics
    .filter(({ needs }) => !needs || switches[needs])
    .map(({ answers, ...topic }) => ({
      ...topic,
      answers: Object.fromEntries(
        Object.entries(answers).filter(([, { question, text }]) => {
          const all = plain([question, ...text].join(' '));
          return words.every((word) => all.includes(word));
        }),
      ),
    }))
    .filter(({ answers }) => Object.keys(answers).length > 0);
}
