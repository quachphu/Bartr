import type { Metadata } from 'next';
import Image, { type StaticImageData } from 'next/image';
import Link from 'next/link';

import { Icon } from '@/components/icon';
import {
  Closing,
  closingButton,
  Columns,
  LinkList,
  PictureAndWords,
  Section,
} from '@/components/page';
import coat from '@/photos/coat.jpg';
import denim from '@/photos/denim.jpg';
import dress from '@/photos/dress.jpg';
import hero from '@/photos/hero.jpg';
import hoodie from '@/photos/hoodie.jpg';
import listingScreen from '@/photos/screen-listing.png';
import placeScreen from '@/photos/screen-place.png';

import styles from './home.module.css';

export const metadata: Metadata = {
  title: 'BARTR | Good clothes, passed on by hand',
  description:
    'The clothing exchange for verified university students. Sell, swap, borrow or give away, in person and on campus.',
};

const ways: readonly { title: string; text: string; photo: StaticImageData }[] = [
  {
    title: 'Sell',
    text: 'Set a price and receive the full amount after the exchange.',
    photo: coat,
  },
  { title: 'Swap', text: 'Exchange one item for another, with or without cash.', photo: denim },
  {
    title: 'Borrow',
    text: 'Use an item for up to 72 hours. A card hold is not a charge.',
    photo: dress,
  },
  {
    title: 'Give away',
    text: 'Offer an item free of charge to a student who needs it.',
    photo: hoodie,
  },
];

/** Figma: 05 Website, "Home" (96:2533 on a computer, 96:3029 on a phone). */
export default function HomePage() {
  return (
    <>
      <section className={styles.hero}>
        <Image src={hero} alt="" preload sizes="100vw" className={styles.heroPhoto} />
        <div className={styles.heroWords}>
          <h1 className="text-display">Good clothes, passed on by hand</h1>
          <p className="text-body-lg">
            BARTR is the clothing exchange for verified university students. Sell, swap, borrow or
            give away, in person and on campus.
          </p>
          <Link href="/early-access" className="button">
            Join early access
          </Link>
          <p className={`text-label ${styles.soon}`}>
            <Icon name="phone" size={20} />
            Coming soon to iPhone and Android
          </p>
          <Link href="/how-it-works" className="text-label text-link">
            Learn how it works
          </Link>
        </div>
      </section>
      <Section>
        <p className={`text-h1 ${styles.purpose}`}>
          We make secondhand clothing accessible, affordable and sustainable within university
          communities.
        </p>
        <Link href="/about" className="text-label text-link">
          Our mission and values
        </Link>
      </Section>
      <Section
        tinted
        title="Four ways to exchange"
        text="Every item can be offered in one way or in all of them. Selling and borrowing open after our payment partner has confirmed them."
      >
        <div className={styles.ways}>
          {ways.map(({ title, text, photo }) => (
            <div key={title}>
              <Image src={photo} alt="" sizes="(min-width: 900px) 288px, 100vw" />
              <h3 className="text-h3">{title}</h3>
              <p className="text-body muted">{text}</p>
            </div>
          ))}
        </div>
      </Section>
      <PictureAndWords
        isScreen
        photo={listingScreen}
        title="A listing from a few photos"
        text={[
          'Take a few photos, and AI prepares a first draft with the title, color, size and description. You review every field, and you always choose the price and the condition yourself.',
        ]}
      >
        <Link href="/how-it-works" className="button button-outline">
          How listing works
        </Link>
      </PictureAndWords>
      <PictureAndWords
        tinted
        isScreen
        wordsFirst
        photo={placeScreen}
        title="Meet in places you already know"
        text={[
          'BARTR suggests public places on campus and times that suit both students. There is no shipping, and no home address is ever shared.',
        ]}
      >
        <Link href="/safety" className="button button-outline">
          Read about safety
        </Link>
      </PictureAndWords>
      <Section title="Designed around trust">
        <Columns
          points={[
            {
              icon: 'shield',
              title: 'Verified students',
              text: 'Members confirm a school email before they can exchange items or send messages.',
            },
            {
              icon: 'card',
              title: 'Protected payments',
              text: 'The seller is paid only after both students confirm the exchange.',
            },
            {
              icon: 'chat',
              title: 'Reports are reviewed by people',
              text: 'A member of our team reads every report. AI does not make these decisions.',
            },
          ]}
        />
      </Section>
      <Section tinted title="The company">
        <LinkList
          rows={[
            {
              href: '/about',
              title: 'About BARTR',
              text: 'Our vision, our mission and what we stand for',
            },
            { href: '/impact', title: 'Impact', text: 'Why keeping clothes in use matters' },
            { href: '/press', title: 'Press', text: 'Facts, logo and contact for journalists' },
          ]}
        />
      </Section>
      <Closing
        title="Open your wardrobe to your campus"
        text="For university students who are 18 or older."
      >
        <Link href="/early-access" className={closingButton}>
          Join early access
        </Link>
      </Closing>
    </>
  );
}
