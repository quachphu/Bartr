import type { Metadata } from 'next';
import Link from 'next/link';

import {
  Closing,
  closingButton,
  Columns,
  PageTitle,
  PictureAndWords,
  Section,
  WidePhoto,
} from '@/components/page';
import table from '@/photos/table.jpg';
import tote from '@/photos/tote.jpg';

export const metadata: Metadata = {
  title: 'Impact | BARTR',
  description: 'What happens to clothes, and what we can change.',
};

const source =
  'https://www.epa.gov/facts-and-figures-about-materials-waste-and-recycling/textiles-material-specific-data';

/** Figma: 05 Website, "Impact" (96:3539). */
export default function Page() {
  return (
    <>
      <PageTitle
        title="A longer life for good clothes"
        text="The most sustainable piece of clothing is the one that already exists."
      />
      <WidePhoto photo={table} />
      <Section
        title="The size of the problem"
        text="Figures for the United States in 2018, the latest published by the U.S. Environmental Protection Agency."
      >
        <Columns
          lined
          isFigures
          points={[
            { title: '17 million tons', text: 'of textiles became waste' },
            { title: '11.3 million tons', text: 'of them went to landfill' },
            { title: '14.7%', text: 'were recycled' },
          ]}
        />
        <p className="text-small muted">
          Source:{' '}
          <a className="text-link" href={source}>
            U.S. EPA, Facts and Figures about Materials, Waste and Recycling: Textiles
          </a>
        </p>
      </Section>
      <PictureAndWords
        tinted
        photo={tote}
        title="What we can change"
        text={[
          'When a student wears something that already exists, a new item does not have to be made, packed or shipped.',
          'Because our students meet on campus, there is no parcel and no delivery van.',
        ]}
      />
      <Section
        title="How we will measure it"
        text="We publish a number only when we can explain how we counted it."
      >
        <Columns
          lined
          points={[
            {
              title: 'Pieces kept in use',
              text: 'Every completed sale, swap, loan and gift, counted once.',
            },
            {
              title: 'Payments received by students',
              text: 'What sellers received, before any withdrawal cost.',
            },
            {
              title: 'Items returned in good condition',
              text: 'How often a borrowed item is returned in its original condition.',
            },
          ]}
        />
      </Section>
      <Closing
        title="One item is a good start"
        text="Perhaps there is one you have not worn this year."
      >
        <Link href="/early-access" className={closingButton}>
          Join early access
        </Link>
      </Closing>
    </>
  );
}
