'use client';

import Link from 'next/link';

import { Check, Choice, Field, FileField, Form } from '@/components/form';
import { places, readApplication, sizeOf, yesOrNo } from '@/lib/application';
import { type ApplicationFor, questionsOf } from '@/lib/roles';

import { sendApplication } from './actions';
import styles from './careers.module.css';

/** Figma: 05 Website, "Apply: …" and "Apply: …, review" (266:16046, 266:18187). */
export function ApplyForm({ role }: { role: ApplicationFor }) {
  const { question, linkLabel } = questionsOf(role);
  return (
    <Form
      action={sendApplication}
      button="Send my application"
      review={{
        button: 'Review my application',
        change: 'Change my answers',
        check: (data) => readApplication(role, data).errors,
        show: (data) => <Review role={role} data={data} />,
      }}
    >
      <input type="hidden" name="role" value={role} />
      <p className={`text-label ${styles.steps}`}>Step 1 of 2: Your answers</p>
      <h2 className="text-h3">Your details</h2>
      <div className={styles.pair}>
        <Field name="first-name" label="First name" autoComplete="given-name" maxLength={100} />
        <Field name="last-name" label="Last name" autoComplete="family-name" maxLength={100} />
      </div>
      <Field
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
        help="We send our answer to this address."
      />
      <Field optional name="phone" label="Phone number" autoComplete="tel" maxLength={40} />
      <h2 className="text-h3">Your resume</h2>
      <FileField
        name="resume"
        label="Resume"
        accept=".pdf,.docx"
        invitation="Drag your resume here, or choose a file"
        help="PDF or Word (DOCX), up to 4 MB"
      />
      <Field optional name="link" label={linkLabel} maxLength={300} />
      <h2 className="text-h3">{role === 'future' ? 'About you' : 'About this role'}</h2>
      <Field
        long
        name="answer"
        label={question}
        placeholder="Three or four sentences are enough"
        maxLength={2000}
      />
      <Choice name="place" label="Where would you like to work?" options={places} />
      <Field name="start" label="When could you begin?" maxLength={100} />
      <h2 className="text-h3">Please confirm</h2>
      <Choice name="adult" label="Are you 18 or older?" options={yesOrNo} />
      <Choice
        name="may-work"
        label="Are you permitted to work in the United States?"
        options={yesOrNo}
      />
      <Check name="read" label="I have read how BARTR uses my application" />
      <Check name="may-contact" label="BARTR may contact me about other roles, optional" />
      <Link href="/careers/your-application" target="_blank" className="text-label text-link">
        Read how we use your application, opens a new tab
      </Link>
    </Form>
  );
}

function Review({ role, data }: { role: ApplicationFor; data: FormData }) {
  const { answers } = readApplication(role, data);
  const groups = [
    [
      'Your details',
      [
        ['Name', `${answers.firstName} ${answers.lastName}`],
        ['Email', answers.email],
        ['Phone number', answers.phone || 'Not provided'],
      ],
    ],
    [
      'Your resume',
      [
        ['File', answers.resume ? `${answers.resume.name}, ${sizeOf(answers.resume.size)}` : ''],
        ['Link', answers.link || 'Not provided'],
      ],
    ],
    [
      role === 'future' ? 'About you' : 'About this role',
      [
        ['Your answer', answers.answer],
        ['Place of work', answers.place],
        ['Start date', answers.start],
      ],
    ],
    [
      'Your confirmations',
      [
        ['18 or older', answers.isAdult],
        ['Permitted to work in the United States', answers.mayWork],
        ['Contact about other roles', answers.mayContact ? 'Yes' : 'No'],
      ],
    ],
  ] as const;
  return (
    <div className={styles.review}>
      <p className={`text-label ${styles.steps} ${styles.last}`}>Step 2 of 2: Review and send</p>
      <h2 className="text-h2">Please review your application</h2>
      {groups.map(([title, rows]) => (
        <section key={title}>
          <h3 className="text-h3">{title}</h3>
          <dl>
            {rows.map(([label, value]) => (
              <div key={label}>
                <dt className="text-small muted">{label}</dt>
                <dd className="text-body">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
