import type { IconName } from '@bartr/design-tokens';

import type { EarningsQuestion } from '@/lib/backend';

/** What Stripe asks for, in our words. Figma 15.19, 15.29 and 15.30. Never a guess about the student. */
export const questionWords: Record<
  EarningsQuestion,
  { icon: IconName; title: string; text: string }
> = {
  name: {
    icon: 'user',
    title: 'Your legal name',
    text: 'It must be the same as at your bank.',
  },
  birthday: {
    icon: 'calendar',
    title: 'Your date of birth',
    text: 'Entered only in the form of Stripe.',
  },
  tax_number: {
    icon: 'lock',
    title: 'Your tax number',
    text: 'SSN or ITIN. BARTR does not receive it.',
  },
  address: { icon: 'home', title: 'Your home address', text: 'Other students never see it.' },
  contact: { icon: 'phone', title: 'Your phone number or email', text: 'Only for Stripe.' },
  bank: {
    icon: 'building',
    title: 'Your bank account',
    text: 'Please use an account in your own name.',
  },
  photo_id: {
    icon: 'card',
    title: 'Passport, driver license or state ID',
    text: 'It must be valid and show your full name. The photo goes directly to Stripe.',
  },
  terms: { icon: 'edit', title: 'The terms of Stripe', text: 'You agree to them in the form.' },
  other: { icon: 'info', title: 'One more question', text: 'The form of Stripe shows it.' },
};
