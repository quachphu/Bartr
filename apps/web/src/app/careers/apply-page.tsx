import { FormPage } from '@/components/form-page';
import { type ApplicationFor, roleOf } from '@/lib/roles';

import { ApplyForm } from './apply-form';

const careers = { href: '/careers', label: 'Careers' };

/** Figma: 05 Website, "Apply: …" (266:16046) and "Apply: future roles" (267:25701). */
export function ApplyPage({ role }: { role: ApplicationFor }) {
  const title = role === 'future' ? null : roleOf(role).title;
  return (
    <FormPage
      path={title ? [careers, { href: `/careers/${role}`, label: title }] : [careers]}
      title={title ? `Apply: ${title}` : 'Submit your resume'}
      text={[
        'It takes about five minutes. Every application comes through this page, so that each one receives the same attention.',
        'Your resume remains private. Only the people who decide about this application can open it.',
        'A person reads every application. We do not use software to score or to reject applicants.',
      ]}
    >
      <ApplyForm role={role} />
    </FormPage>
  );
}
