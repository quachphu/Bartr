import type { Metadata } from 'next';
import Link from 'next/link';

import { Closing, closingButton, PageTitle, PictureAndWords, Section } from '@/components/page';
import codeScreen from '@/photos/screen-code.png';
import listingScreen from '@/photos/screen-listing.png';
import offerScreen from '@/photos/screen-offer.png';
import timeScreen from '@/photos/screen-time.png';

import styles from './how-it-works.module.css';

export const metadata: Metadata = {
  title: 'How it works | BARTR',
  description: 'Four steps, from your wardrobe to the next person who wears it.',
};

const columns = ['Way', 'Good for', 'Payment', 'Afterwards'];
const ways = [
  [
    'Sell',
    'Clothes with a clear value',
    'The seller receives the full price they set',
    'The item has a new owner',
  ],
  [
    'Swap',
    'A change without spending',
    'No charge, or cash to balance the values',
    'Both items have new owners',
  ],
  [
    'Borrow',
    'One event, one interview',
    'A rental price, a service fee and a card hold',
    'The item is returned to its owner',
  ],
  ['Give away', 'Items that deserve a new owner', 'No charge', 'The item has a new owner'],
] as const;

/** Figma: 05 Website, "How it works" (98:8150). */
export default function Page() {
  return (
    <>
      <PageTitle
        title="How BARTR works"
        text="Four steps, from your wardrobe to the next person who wears it."
      >
        <Link href="/early-access" className="button">
          Join early access
        </Link>
      </PageTitle>
      <PictureAndWords
        isScreen
        wordsFirst
        photo={listingScreen}
        step="Step 1"
        title="List an item"
        text={[
          'Take a photo of the front, the back and the label. AI suggests the details, and you check them. Then choose what you offer.',
        ]}
      />
      <PictureAndWords
        tinted
        isScreen
        photo={offerScreen}
        step="Step 2"
        title="Make an offer"
        text={[
          'Offer a swap, or ask for a free item. The other student has 48 hours to answer, and nothing is final before you both confirm in person.',
        ]}
      />
      <PictureAndWords
        isScreen
        wordsFirst
        photo={timeScreen}
        step="Step 3"
        title="Agree on a time and a place"
        text={[
          'Choose a public place on campus, a day and a time that suit both students. You can share the plan with a friend.',
        ]}
      />
      <PictureAndWords
        tinted
        isScreen
        photo={codeScreen}
        step="Step 4"
        title="Check the item and confirm"
        text={[
          'Check the item together. When everything is in order, one student scans the code of the other. Only then is the exchange final.',
        ]}
      />
      <Section
        title="Which way suits you?"
        text="Selling and borrowing open after our payment partner has confirmed them."
      >
        {/* The roles keep it a table for a screen reader, also where a phone shows one way below the other. */}
        <table role="table" className={styles.table}>
          <thead role="rowgroup">
            <tr role="row">
              {columns.map((column) => (
                <th key={column} role="columnheader" scope="col" className="text-label">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup">
            {ways.map(([way, ...cells]) => (
              <tr key={way} role="row">
                <th role="rowheader" scope="row" className="text-h3">
                  {way}
                </th>
                {cells.map((cell, index) => (
                  <td
                    key={cell}
                    role="cell"
                    data-column={columns[index + 1]}
                    className="text-body muted"
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
      <Closing title="Are you ready for your first item?">
        <Link href="/early-access" className={closingButton}>
          Join early access
        </Link>
      </Closing>
    </>
  );
}
