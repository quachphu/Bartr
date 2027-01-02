import { contactEmail } from '@bartr/content';
import type { Metadata } from 'next';

import { PolicyPage } from '@/components/policy-page';

export const metadata: Metadata = { title: 'Accessibility | BARTR' };

/** Figma: 05 Website, "Accessibility" (101:13947). */
export default function Page() {
  return (
    <PolicyPage
      title="Accessibility"
      short={[
        'Everyone should be able to use BARTR.',
        'If something makes it difficult, please tell us, and we will improve it.',
      ]}
      parts={[
        {
          title: 'Our goal',
          text: 'We design the app and this website to meet the Web Content Accessibility Guidelines 2.2, level AA.',
        },
        {
          title: 'What we do',
          text: 'Text has enough contrast, and it can grow to twice its size. Every button has a name that a screen reader can say. Buttons are large enough to select with one finger. We never use color alone to explain something. If you cannot use the camera, you can type the code.',
        },
        {
          title: 'What we still test',
          text: 'We have not finished our tests with people who use a screen reader or a switch. We publish known problems here before launch.',
        },
        {
          title: 'Report a difficulty',
          text: `Please write to ${contactEmail}. Tell us what you wanted to do, and which phone or browser you use. We look for another way for you until it is solved.`,
        },
      ]}
    />
  );
}
