import type { Metadata } from 'next';
import { policies } from '@bartr/content';

import { LinkList, PageTitle, Section } from '@/components/page';

export const metadata: Metadata = {
  title: 'Policies | BARTR',
  description: 'Our terms, our guidelines and how we protect your data.',
};

/** Figma: 05 Website, "Policies" (102:14202). */
export default function Page() {
  return (
    <>
      <PageTitle
        title="Policies"
        text="Written in plain language. They are drafts until a lawyer has reviewed them."
      />
      <Section>
        <LinkList
          rows={[
            ...Object.entries(policies).map(([id, { title, short }]) => ({
              href: `/policies/${id}`,
              title,
              text: short[0],
            })),
            {
              href: '/accessibility',
              title: 'Accessibility',
              text: 'Everyone should be able to use BARTR.',
            },
          ]}
        />
      </Section>
    </>
  );
}
