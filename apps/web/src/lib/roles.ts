/**
 * The open roles. Researched on January 1, 2027 in open founding roles of companies from Y Combinator and
 * the a16z portfolio, and in hiring advice of a16z and CRV. Reasons: docs/product/founding-roles.md.
 * Pay, equity and hours are not decided, so the pages say so. Never add a number here without the team.
 */
type Role = {
  readonly title: string;
  readonly team: string;
  readonly place: 'On campus' | 'On campus or remote';
  /** One sentence: what this person makes true for a student. */
  readonly summary: string;
  readonly owns: readonly string[];
  readonly brings: readonly string[];
  readonly notNeeded: string;
  readonly first90: readonly [string, string, string];
  readonly question: string;
  readonly linkLabel: string;
};

export const roles = {
  engineer: {
    title: 'Founding Engineer',
    team: 'Engineering',
    place: 'On campus or remote',
    summary:
      'Own the app that students open when they need something to wear, from the first idea to the phone in their hand.',
    owns: [
      'The whole product: the app for iPhone and Android, the database behind it and the website',
      'The moments that need trust: payments, the exchange code, photos and student data',
      'What we build next. You talk with students every week and come back with a decision',
      'The engineering standard: tests, security and the way the next engineers work',
    ],
    brings: [
      'You have taken a product from nothing to real users, and you can show it to us',
      'You are strong in one part of our tools and learn the rest quickly: TypeScript, React Native, Next.js, Postgres',
      'You can explain a difficult fault: what you tried, and how you knew that it was solved',
      'You use AI tools every day, and you take full responsibility for the code they write',
      'You decide with incomplete information, and you change your mind when the facts change',
    ],
    notNeeded: 'A degree or a number of years. We look at what you have built.',
    first90: [
      'You watch students use the app, and you release your first improvement.',
      'You own one complete part, for example listing an item, with its numbers and its faults.',
      'You have made one of our largest risks smaller, and the next engineer can continue your work.',
    ],
    question:
      'Please describe something you built that other people used. What was the most difficult decision?',
    linkLabel: 'Link to your code or project',
  },
  designer: {
    title: 'Founding Designer',
    team: 'Design',
    place: 'On campus or remote',
    summary: 'Make every step clear, from the first photo to the completed exchange.',
    owns: [
      'How BARTR looks, reads and feels in the app, on the website and on campus',
      'The complete path of a student, including the moments when something goes wrong',
      'The design system: colors, type, components and the words on every button',
      'The evidence. You test with students, and you remove what they do not understand',
    ],
    brings: [
      'A portfolio with one product that people use, and the reasons behind your decisions',
      'You design in Figma, and you can build or test your idea in a working prototype',
      'You care about words, spacing and movement as much as about pictures',
      'You design for everyone: large text, dark mode, screen readers and a small phone in the sun',
      'You say no to a beautiful screen that does not help the student',
    ],
    notNeeded: 'Experience at a famous company. We look at your taste and your reasons.',
    first90: [
      'You watch students list, swap and meet, and you correct the step where most of them stop.',
      'You own the design system, and every new screen uses it.',
      'You have redesigned one complete path, and you can show with numbers that it became easier.',
    ],
    question: 'Please describe a design decision that you changed after listening to a user.',
    linkLabel: 'Link to your portfolio',
  },
  gtm: {
    title: 'Founding GTM',
    team: 'Go-to-market',
    place: 'On campus',
    summary:
      'Open our first campus, student by student, and write the plan that opens the next one.',
    owns: [
      'The launch at our first campus: who hears about BARTR first, where, and from whom',
      'The first closets. A marketplace is empty until somebody fills it, and that is your first task',
      'Our partners: student groups, sustainability teams, residence halls and campus events',
      'The guide for the next campus: what worked, what it cost and what you would not repeat',
    ],
    brings: [
      'You have brought people together for something new: a club, an event, a shop or a company',
      'You ask in person, you hear "no" many times, and you return with a better question',
      'You can show a result with a number, and say which part of it was yours',
      'You keep your promises to partners, and you write things down so others can continue',
      'You are honest with students, also when the honest answer is "not yet"',
    ],
    notNeeded: 'A background in sales. We look for a person who makes things happen.',
    first90: [
      'You talk with fifty students and ten groups, and you choose where we begin.',
      'You have filled the first closets, and students exchange clothes without your help.',
      'You have written the guide for the next campus, with real numbers and real costs.',
    ],
    question:
      'How would you get the first one hundred items into BARTR at a campus where nobody knows us?',
    linkLabel: 'Link to something you organized',
  },
  growth: {
    title: 'Founding Growth',
    team: 'Growth',
    place: 'On campus or remote',
    summary: 'Find out why students come, why they stay and why they tell a friend.',
    owns: [
      'The path from the first visit to the first completed exchange, and every step where we lose people',
      'The stories we tell: short videos, posts and emails that students want to share',
      'Small experiments every week. You stop what does not work, and you explain why',
      'The numbers. One honest page that shows the whole team how we are doing',
    ],
    brings: [
      'You have grown something from zero: an account, a community, a newsletter or a product',
      'You can show the numbers, and explain which decisions were yours',
      'You write, film and edit well enough to publish today, without waiting for anybody',
      'You read data yourself, and you see the difference between a real change and luck',
      'You never buy attention with a promise that the product does not keep',
    ],
    notNeeded: 'A large budget or a large audience. We look for speed, taste and honesty.',
    first90: [
      'You measure every step from the first visit to the first exchange.',
      'You have run ten experiments, stopped most of them and repeated the best one.',
      'One way of reaching students works again and again, and we know what it costs.',
    ],
    question: 'Please describe something you grew from zero. Which decision made the difference?',
    linkLabel: 'Link to something you grew',
  },
} as const satisfies Record<string, Role>;

export type RoleName = keyof typeof roles;
export const roleNames = Object.keys(roles) as RoleName[];
export const isRole = (name: string): name is RoleName => Object.hasOwn(roles, name);
export const roleOf = (name: RoleName): Role => roles[name];

/** "Future" is for a person who fits no open role today. */
export type ApplicationFor = RoleName | 'future';
export const questionsOf = (name: ApplicationFor) =>
  name === 'future'
    ? { question: 'How would you like to contribute?', linkLabel: 'Link' }
    : roleOf(name);
