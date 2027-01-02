import type { IconName } from '@bartr/design-tokens';

import type { Case, DamageKind, ProblemReason, QuestionKind, ReportReason } from './backend';

type Reason<Value> = {
  readonly value: Value;
  readonly title: string;
  readonly text?: string;
  readonly icon: IconName;
};

export const reportReasons: readonly Reason<ReportReason>[] = [
  { value: 'stolen', title: 'Copied or stolen item', icon: 'tag' },
  { value: 'pay_outside', title: 'Request to pay outside BARTR', icon: 'card' },
  { value: 'disrespectful', title: 'Disrespectful or threatening message', icon: 'chat' },
  { value: 'not_allowed', title: 'Item that is not allowed', icon: 'block' },
];

export const problemReasons = (name: string): readonly Reason<ProblemReason>[] => [
  {
    value: 'not_as_described',
    title: 'Not as described',
    text: 'Size, condition or brand is different',
    icon: 'tag',
  },
  { value: 'no_show', title: `${name} did not arrive`, icon: 'clock' },
  { value: 'damaged', title: 'The item is damaged', icon: 'alert' },
  {
    value: 'unsafe',
    title: 'I do not feel safe',
    text: 'Please leave first. We answer these reports first',
    icon: 'shield',
  },
  { value: 'other', title: 'Something else', icon: 'help' },
];

/** What a lender can report after the return. */
export const damageKinds: readonly Reason<DamageKind>[] = [
  { value: 'stain', title: 'Stain or smell', text: 'Cleaning is enough', icon: 'info' },
  { value: 'small_damage', title: 'Small damage', text: 'A repair can fix it', icon: 'tag' },
  {
    value: 'serious_damage',
    title: 'Serious damage',
    text: 'The item can no longer be worn',
    icon: 'alert',
  },
];
/** What a borrower can report while the item is with them. */
export const lossKinds: readonly Reason<DamageKind>[] = [
  { value: 'broken', title: 'The item is damaged', icon: 'alert' },
  { value: 'lost', title: 'It is lost', icon: 'search' },
  { value: 'stolen', title: 'It was stolen', icon: 'shield' },
];
const loanReasons: readonly { value: string; title: string }[] = [
  ...damageKinds,
  ...lossKinds,
  { value: 'missing', title: 'Missing item' },
];

/** The topics of each form: what the student reads, and what the database keeps. */
export const topics: Record<QuestionKind, Record<string, string>> = {
  help: {
    'An exchange': 'exchange',
    'My account': 'account',
    'A problem in the app': 'app',
    'Something else': 'other',
  },
  data: {
    'Full name': 'full_name',
    'School email': 'school_email',
    'Exchange record': 'exchange_record',
    Review: 'review',
    Other: 'other',
  },
  review: { 'My paused account': 'paused' },
};

const capital = (words: string) => words.slice(0, 1).toUpperCase() + words.slice(1);

/** What a case is about, in a few words. */
export function aboutWords({ kind, reason, item, other }: Case): string {
  switch (kind) {
    case 'report':
      return reportReasons.find(({ value }) => value === reason)?.title ?? 'A report';
    case 'problem': {
      const what = problemReasons(other?.preferred_name ?? 'The other student');
      const title = what.find(({ value }) => value === reason)?.title ?? 'A problem';
      return item ? `${title}: ${item.title}` : title;
    }
    case 'loan': {
      const title = loanReasons.find(({ value }) => value === reason)?.title ?? 'A loan';
      return item ? `${title}: ${item.title}` : title;
    }
    case 'image':
      return 'Private image';
    case 'help':
    case 'data':
    case 'review': {
      if (reason === 'copy') return 'A copy of my data';
      const topic = Object.entries(topics[kind]).find(([, value]) => value === reason)?.[0];
      return kind === 'data' ? `Correct: ${topic ?? 'my data'}` : capital(topic ?? 'A question');
    }
  }
}
