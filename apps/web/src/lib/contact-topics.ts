import type { IconName } from '@bartr/design-tokens';

type Extra = { readonly label: string; readonly help?: string; readonly optional?: true };
type Topic = {
  readonly title: string;
  readonly group: 'Help with BARTR' | 'Your rights' | 'Working with BARTR';
  readonly icon: IconName;
  /** The line in the list of topics. */
  readonly summary: string;
  readonly text: readonly string[];
  readonly choices: readonly { readonly label: string; readonly options: readonly string[] }[];
  readonly extras: readonly Extra[];
  readonly nameIsOptional?: true;
};

/**
 * Figma: 05 Website, "Contact: …" (268:25415 to 268:39275). The names are also the reasons in the database.
 * Times for an answer are in Figma, but nobody has promised them yet. So they are not here.
 */
export const topics = {
  exchange: {
    title: 'Help with an exchange',
    group: 'Help with BARTR',
    icon: 'exchange',
    summary: 'Get support when you cannot open the app.',
    text: [
      'The fastest way is the app: please open the exchange and select “Get help”. This form is for students who cannot open the app.',
    ],
    choices: [
      {
        label: 'What happened?',
        options: [
          'The other student did not arrive',
          'The item is not as described',
          'Something else',
        ],
      },
    ],
    extras: [
      {
        label: 'Exchange number',
        help: 'You find it on the page of your exchange.',
        optional: true,
      },
    ],
  },
  account: {
    title: 'Your account',
    group: 'Help with BARTR',
    icon: 'user',
    summary: 'Login, school email or a missing code.',
    text: [
      'Please write to us if you cannot log in or no longer have access to your school email.',
      'We never ask for a password or a code.',
    ],
    choices: [
      {
        label: 'What do you need?',
        options: ['I cannot log in', 'I lost my school email', 'No code arrives', 'Something else'],
      },
    ],
    extras: [{ label: 'Username', optional: true }],
  },
  safety: {
    title: 'A safety concern',
    group: 'Help with BARTR',
    icon: 'shield',
    summary: 'A person, an item, a message or a meeting.',
    text: [
      'We read safety messages first. You do not need an account, and we never tell the other person who wrote to us.',
    ],
    choices: [
      { label: 'What is it about?', options: ['A person', 'An item', 'A message', 'A meeting'] },
    ],
    extras: [
      { label: 'Username or link', optional: true },
      { label: 'When and where', optional: true },
    ],
    nameIsOptional: true,
  },
  privacy: {
    title: 'Privacy',
    group: 'Your rights',
    icon: 'lock',
    summary: 'A copy, a correction or the deletion of your data.',
    text: [
      'In the app, you can do most of this yourself: Profile, then “Privacy and safety”.',
      'Before we send or change data, we check that the request comes from you.',
    ],
    choices: [
      {
        label: 'What would you like to do?',
        options: ['Receive a copy', 'Correct my data', 'Delete my data', 'Ask a question'],
      },
      { label: 'Which data is it about?', options: ['My app account', 'A message to you'] },
    ],
    extras: [],
  },
  accessibility: {
    title: 'Accessibility',
    group: 'Your rights',
    icon: 'heart',
    summary: 'Something was difficult to use.',
    text: ['Please tell us what was difficult. You do not need to explain a health condition.'],
    choices: [{ label: 'Where was it?', options: ['iPhone app', 'Android app', 'Website'] }],
    extras: [{ label: 'Page or screen', optional: true }],
  },
  security: {
    title: 'A security issue',
    group: 'Your rights',
    icon: 'alert',
    summary: 'You found a weak point in the app or the website.',
    text: [
      'Thank you for helping us to protect students.',
      'Please do not open, change or share the data of other people while you test.',
    ],
    choices: [],
    extras: [{ label: 'Where did you find it?' }],
  },
  legal: {
    title: 'Legal and copyright',
    group: 'Your rights',
    icon: 'info',
    summary: 'Copyright, brands and requests from authorities.',
    text: [
      'Please use this form for a copyright or brand question, or for a request from an authority.',
    ],
    choices: [
      {
        label: 'What is it about?',
        options: ['Copyright or brand', 'A request from an authority', 'Another legal question'],
      },
    ],
    extras: [
      { label: 'Organization', optional: true },
      { label: 'Link to the item or page', optional: true },
    ],
  },
  press: {
    title: 'Press',
    group: 'Working with BARTR',
    icon: 'send',
    summary: 'Questions from journalists.',
    text: ['Please tell us about your deadline, and we will do our best to answer in time.'],
    choices: [],
    extras: [{ label: 'Publication' }, { label: 'Deadline', optional: true }],
  },
  partnership: {
    title: 'Partnership',
    group: 'Working with BARTR',
    icon: 'star',
    summary: 'Student groups, universities and companies.',
    text: ['We are happy to hear from student groups, university offices and local companies.'],
    choices: [
      {
        label: 'Who are you?',
        options: ['Student group', 'University office', 'Company', 'Another organization'],
      },
    ],
    extras: [{ label: 'Organization' }],
  },
  other: {
    title: 'Something else',
    group: 'Working with BARTR',
    icon: 'chat',
    summary: 'Any other question or an idea.',
    text: ['Please write to us about anything that does not fit another topic.'],
    choices: [],
    extras: [],
  },
} as const satisfies Record<string, Topic>;

export type TopicName = keyof typeof topics;
export const isTopic = (name: unknown): name is TopicName =>
  typeof name === 'string' && Object.hasOwn(topics, name);
export const topicOf = (name: TopicName): Topic => topics[name];
export const topicGroups = ['Help with BARTR', 'Your rights', 'Working with BARTR'] as const;
