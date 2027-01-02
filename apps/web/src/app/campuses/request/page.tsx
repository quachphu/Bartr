import type { Metadata } from 'next';

import { Check, Field, Form } from '@/components/form';
import { FormPage } from '@/components/form-page';

import { sendCampusRequest } from './actions';

export const metadata: Metadata = { title: 'Request your campus | BARTR' };

/** Figma: 05 Website, "Request a campus" (97:6924). */
export default function Page() {
  return (
    <FormPage
      path={[{ href: '/campuses', label: 'Campuses' }]}
      title="Request your campus"
      text={['We will write to you once, when we plan to open on your campus.']}
    >
      <Form action={sendCampusRequest} button="Send request">
        <Field name="school" label="Name of your university" autoComplete="organization" />
        <Field
          name="email"
          label="Your school email"
          type="email"
          autoComplete="email"
          help="We use it only for this request."
        />
        <Check name="help" label="I would like to help open BARTR on my campus" />
      </Form>
    </FormPage>
  );
}
