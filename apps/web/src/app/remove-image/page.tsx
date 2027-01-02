import type { Metadata } from 'next';
import Link from 'next/link';

import { Check, Field, Form } from '@/components/form';
import { FormPage } from '@/components/form-page';
import { Columns, Section } from '@/components/page';

import { sendImageRequest } from './actions';

export const metadata: Metadata = {
  title: 'Remove a private image | BARTR',
  description: 'Ask us to remove an intimate image that was shared without your consent.',
};

/** Figma: 05 Website, "Remove a private image" (100:14195). */
export default function Page() {
  return (
    <>
      <FormPage
        path={[{ href: '/help', label: 'Help center' }]}
        title="Remove a private image"
        text={[
          'If BARTR shows an intimate or private image of you without your consent, please ask us to remove it. This includes images made or changed with AI. We are here to support you.',
          'You do not need an account. You, or a person you trust, can send this form. Your request is confidential.',
          'If you are in danger, please call 911.',
        ]}
      >
        <Form action={sendImageRequest} button="Send request">
          <Field
            long
            name="where"
            label="Where is the image?"
            help="A link, the name of the item, or a description. Please do not send us the image."
            maxLength={2000}
          />
          <Field
            name="contact"
            label="How can we reach you?"
            help="An email address or a phone number."
          />
          <Check name="minor" label="The person in the image may be under 18" />
          <Check
            name="true"
            label="I believe in good faith that this image was shared without consent"
          />
          <Field
            name="signature"
            label="Your signature"
            help="Please type your full name."
            autoComplete="name"
            maxLength={100}
          />
        </Form>
      </FormPage>
      <Section tinted title="What happens next">
        <Columns
          lined
          points={[
            { title: 'Immediately', text: 'You receive a reference number.' },
            {
              title: 'Then',
              text: 'A member of our team reviews your request before all other reports.',
            },
            {
              title: 'Within 48 hours',
              text: 'We remove the image, look for copies in BARTR and inform you when it is complete.',
            },
          ]}
        />
        <Link href="/policies/private-images" className="text-label text-link">
          Read the full policy
        </Link>
      </Section>
    </>
  );
}
