import type { Metadata } from 'next';
import Link from 'next/link';

import { Field, Form } from '@/components/form';
import { FormPage } from '@/components/form-page';

import { deleteWithCode } from '../actions';

export const metadata: Metadata = { title: 'Enter the code | BARTR' };

/** Figma: 05 Website, "Delete Account, enter code" (100:13380). */
export default function Page() {
  return (
    <FormPage
      path={[
        { href: '/help', label: 'Help center' },
        { href: '/delete-account', label: 'Delete Account' },
      ]}
      title="Enter the code"
      text={[
        'If this address has an account, we sent a six-digit code to it. The code is valid for ten minutes.',
        'Your account will be deleted after you confirm. This cannot be undone.',
      ]}
      aside={
        <Link href="/delete-account" className="text-label text-link">
          Ask for a new code
        </Link>
      }
    >
      <Form action={deleteWithCode} button="Delete my account">
        <Field
          name="code"
          label="Six-digit code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={10}
        />
      </Form>
      <Link href="/" className="button button-outline">
        Keep my account
      </Link>
    </FormPage>
  );
}
