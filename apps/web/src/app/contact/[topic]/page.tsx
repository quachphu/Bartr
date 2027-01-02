import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Choice, Field, Form } from '@/components/form';
import { FormPage } from '@/components/form-page';
import { Notice } from '@/components/notice';
import { isTopic, topicOf, topics } from '@/lib/contact-topics';

import { sendLetter } from '../actions';

type Props = { params: Promise<{ topic: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(topics).map((topic) => ({ topic }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { topic } = await params;
  return isTopic(topic) ? { title: `${topics[topic].title} | BARTR` } : {};
}

/** Figma: 05 Website, "Contact: a safety concern" (268:28496) and the nine others. */
export default async function Page({ params }: Props) {
  const { topic: name } = await params;
  if (!isTopic(name)) notFound();
  const { title, text, choices, extras, nameIsOptional } = topicOf(name);
  return (
    <FormPage
      path={[
        { href: '/', label: 'Home' },
        { href: '/contact', label: 'Contact' },
      ]}
      title={title}
      text={text}
      aside={
        <Link href="/contact" className="text-label text-link">
          Choose another topic
        </Link>
      }
    >
      {name === 'safety' && (
        <Notice
          tone="warning"
          title="In danger now? Please call 911."
          text="BARTR cannot send help to a place."
        />
      )}
      <Form action={sendLetter} button="Send message">
        <input type="hidden" name="topic" value={name} />
        {choices.map(({ label, options }) => (
          <Choice key={label} name={label} label={label} options={options} />
        ))}
        {extras.map(({ label, help, optional }) => (
          <Field key={label} name={label} label={label} help={help} optional={optional} />
        ))}
        <Field name="name" label="Your name" optional={nameIsOptional} autoComplete="name" />
        <Field
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
          help="We send our answer to this address."
        />
        <Field
          long
          name="message"
          label="Message"
          placeholder="How can we help you?"
          maxLength={1200}
        />
        <div>
          <p className="text-small muted">
            We use your message to answer you and to improve our service.
          </p>
          <Link href="/policies/privacy" className="text-label text-link">
            Read our Privacy Policy
          </Link>
        </div>
      </Form>
    </FormPage>
  );
}
