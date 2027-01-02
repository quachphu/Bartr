import type { Metadata } from 'next';

import {
  Closing,
  closingButton,
  Columns,
  LinkList,
  PageTitle,
  PictureAndWords,
  Section,
  WidePhoto,
} from '@/components/page';
import { writeTo } from '@/lib/site-pages';
import handoff from '@/photos/handoff.jpg';
import safetyScreen from '@/photos/screen-safety.png';

export const metadata: Metadata = {
  title: 'Safety | BARTR',
  description: 'Verified students, public places and people who read every report.',
};

/** Figma: 05 Website, "Safety" (98:8640). */
export default function Page() {
  return (
    <>
      <PageTitle
        title="Safety at every step"
        text="Clear rules, public places and a team that answers."
      />
      <WidePhoto photo={handoff} />
      <Section title="Before you meet">
        <Columns
          points={[
            {
              icon: 'shield',
              title: 'Verified members',
              text: 'A school email is confirmed before anyone can exchange items or send a message. Other members never see that address.',
            },
            {
              icon: 'user',
              title: 'Age 18 and older',
              text: 'BARTR is only for adults.',
            },
            {
              icon: 'lock',
              title: 'Private by default',
              text: 'Members see a preferred name and reviews. Full names, sizes and free times are never shown. We do not ask for a date of birth or an ID card.',
            },
          ]}
        />
      </Section>
      <PictureAndWords
        tinted
        isScreen
        wordsFirst
        photo={safetyScreen}
        title="At the meetup"
        text={[
          'Meet at a public place from our list, in the daytime if possible. Check the item before anyone scans.',
          'One button shows the emergency number, shares your plan or ends the exchange. Leaving for safety never counts against you.',
        ]}
      />
      <Section title="Afterwards">
        <Columns
          points={[
            {
              icon: 'card',
              title: 'Payment after both confirm',
              text: 'If the meetup does not take place, the buyer receives a full refund.',
            },
            {
              icon: 'chat',
              title: 'Reports read by people',
              text: 'A member of our team reads every report and explains the result. We never share the name of the person who reported.',
            },
            {
              icon: 'block',
              title: 'Block at any time',
              text: 'A blocked member can no longer write to you or send you an offer.',
            },
          ]}
        />
      </Section>
      <Section tinted title="Read more">
        <LinkList
          rows={[
            {
              href: '/policies/guidelines',
              title: 'Community Guidelines',
              text: 'How we treat each other',
            },
            { href: '/help', title: 'Help', text: 'Answers about meeting, codes and reports' },
          ]}
        />
      </Section>
      <Closing title="In an emergency, call 911 first" text="BARTR is not an emergency service.">
        <a href={writeTo('Safety')} className={closingButton}>
          Questions about safety
        </a>
      </Closing>
    </>
  );
}
