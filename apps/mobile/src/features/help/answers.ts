type Answer = { readonly question: string; readonly text: readonly string[] };
type Topic = { readonly title: string; readonly answers: Readonly<Record<string, Answer>> };

/** Help in the app. Only what is built today. Answers about payments and borrowing follow with them. */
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
export function findAnswers(search: string): readonly Topic[] {
  const words = plain(search).split(/\s+/).filter(Boolean);
  return helpTopics
    .map(({ title, answers }) => ({
      title,
      answers: Object.fromEntries(
        Object.entries(answers).filter(([, { question, text }]) => {
          const all = plain([question, ...text].join(' '));
          return words.every((word) => all.includes(word));
        }),
      ),
    }))
    .filter(({ answers }) => Object.keys(answers).length > 0);
}
