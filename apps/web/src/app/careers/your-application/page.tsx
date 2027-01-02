import type { Metadata } from 'next';

import { PolicyPage } from '@/components/policy-page';

export const metadata: Metadata = { title: 'How we use your application | BARTR' };

/** The notice behind "Read how we use your application". A lawyer must read it before launch. */
export default function Page() {
  return (
    <PolicyPage
      title="How we use your application"
      short={[
        'We use your answers only to decide about your application.',
        'A person reads every application. No software scores or rejects you.',
        'Only the people who decide can open your resume.',
      ]}
      action={{ href: '/careers', label: 'View open roles' }}
      parts={[
        {
          title: 'What we collect',
          text: 'Your name, email, resume and answers. A phone number and a link only if you add them. Please do not send a birthday, a photo, a Social Security number or health information.',
        },
        {
          title: 'Why we ask two questions',
          text: 'Our team must be 18 or older, and the law requires permission to work in the United States. We ask only for “yes” or “no”.',
        },
        {
          title: 'Who can see it',
          text: 'The people of Team ReThread who decide about your application. Our database and file storage are run by Supabase, and our website by Vercel. We do not sell your information.',
        },
        {
          title: 'How long we keep it',
          text: 'Four years, because California requires employers to keep applications. After that, we delete it.',
        },
        {
          title: 'Your rights',
          text: 'You can ask for a copy, correct an answer or withdraw your application. Please write to us with your reference number.',
        },
      ]}
    />
  );
}
