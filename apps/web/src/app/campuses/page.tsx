import type { Metadata } from 'next';

import { Closing, closingButton, Columns, PageTitle, Section, WidePhoto } from '@/components/page';
import { writeTo } from '@/lib/site-pages';
import campus from '@/photos/campus.jpg';

export const metadata: Metadata = {
  title: 'Campuses | BARTR',
  description: 'Where BARTR opens, and how we choose the next campus.',
};

const request = writeTo('Request a campus');

/** Figma: 05 Website, "Campuses" (97:6628). */
export default function Page() {
  return (
    <>
      <PageTitle
        title="One campus at a time"
        text="A clothing exchange works when enough people nearby take part. That is why we open each campus with care."
      >
        <a href={request} className="button">
          Request your campus
        </a>
      </PageTitle>
      <WidePhoto photo={campus} />
      <Section title="Where BARTR is">
        <Columns
          lined
          points={[
            {
              title: 'California State University, Long Beach',
              text: 'Long Beach, California. First campus, in preparation.',
            },
            { title: 'Your campus', text: 'Send a request, and tell us about your university.' },
          ]}
        />
      </Section>
      <Section tinted title="How we choose the next one">
        <Columns
          points={[
            {
              title: 'Requests from students',
              text: 'The number of requests from one campus shows us where to go.',
            },
            {
              title: 'Good places to meet',
              text: 'We need public places with light, staff and long opening hours.',
            },
            {
              title: 'A local team',
              text: 'Two or three students who know the campus and answer questions.',
            },
          ]}
        />
      </Section>
      <Closing title="Is your campus missing?" text="A request takes about one minute.">
        <a href={request} className={closingButton}>
          Request your campus
        </a>
      </Closing>
    </>
  );
}
