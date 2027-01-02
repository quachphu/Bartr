import type { Metadata } from 'next';
import Link from 'next/link';

import { Check, Field, Form } from '@/components/form';
import { FormPage } from '@/components/form-page';
import { Section } from '@/components/page';

import { askForCode } from './actions';
import styles from './delete-account.module.css';

export const metadata: Metadata = {
  title: 'Delete Account | BARTR',
  description: 'Delete your BARTR account and your data, also without the app.',
};

/** The same facts as in the app, on "Delete Account" in the settings. */
const results = [
  [
    'Your name, email, items, photos of your listings, saved items, sizes and preferences',
    'Deleted immediately. The files of the photos follow shortly after',
  ],
  ['Your messages and the reviews about you', 'Deleted immediately'],
  [
    'The record and photos of finished exchanges',
    'Kept without your name. The other student needs them',
  ],
  ['Reviews that you wrote', 'Remain visible, without your name'],
  ['Reports about safety', 'Kept without your name, because they help us to protect others'],
  [
    'A paused account',
    'It stays paused when you join again. For this, we keep a code made from your email, not the email itself',
  ],
  ['Backups', 'Deleted when the backup expires'],
] as const;

/** Figma: 05 Website, "Delete Account" (100:12796). The app stores ask for a way without the app. */
export default function Page() {
  return (
    <>
      <FormPage
        path={[{ href: '/help', label: 'Help center' }]}
        title="Delete Account"
        text={[
          'You can use this page if you do not have the app. We will send a code to your school email to confirm that it is you.',
          'Before you begin, please complete or cancel open exchanges.',
        ]}
      >
        <Form action={askForCode} button="Send my code">
          <Field
            name="email"
            label="School email"
            type="email"
            autoComplete="email"
            help="The address you used to create your account."
          />
          <Check name="understood" label="I understand that a deleted account cannot be restored" />
        </Form>
        <Link href="/contact/account" className="text-label text-link">
          I can no longer access that email
        </Link>
      </FormPage>
      <Section tinted title="What happens to your data">
        <dl className={styles.results}>
          {results.map(([data, result]) => (
            <div key={data}>
              <dt className="text-body">{data}</dt>
              <dd className="text-body muted">{result}</dd>
            </div>
          ))}
        </dl>
      </Section>
    </>
  );
}
