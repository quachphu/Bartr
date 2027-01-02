import type { Metadata } from 'next';

import { PolicyPage } from '@/components/policy-page';

export const metadata: Metadata = { title: 'Intimate image removal | BARTR' };

/** Figma: 05 Website, "Intimate image removal" (102:18244). */
export default function Page() {
  return (
    <PolicyPage
      title="Intimate image removal"
      short={[
        'If BARTR shows an intimate image of you without your consent, please ask us to remove it.',
        'You do not need an account.',
        'This includes images made or changed with AI.',
      ]}
      action={{ href: '/remove-image', label: 'Start a removal request' }}
      parts={[
        { title: 'If you are in danger', text: 'Please call 911.' },
        {
          title: 'Request a removal',
          text: 'Use the form on this website or “Report” in the app. You, or a person you trust to act for you, can send it. We ask only for four things: where the image is, a sentence that it was shared without your consent and that you believe this in good faith, a way to reach you, and your signature. A typed name is enough. Please do not send us the image.',
        },
        {
          title: 'What happens',
          text: 'You receive a reference number immediately. A member of our team reviews your request before other reports. We remove a valid case as soon as possible, and within 48 hours. We also remove the copies in BARTR that we know about, and we inform you when it is complete. Your request is confidential.',
        },
        {
          title: 'If the person may be under 18',
          text: 'Please send a report immediately and tell us. Do not save, copy or send the image. We remove it and report it as the law requires.',
        },
      ]}
    />
  );
}
