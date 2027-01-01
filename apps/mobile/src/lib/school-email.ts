import type { Campus } from './backend';

export type SchoolEmailAnswer = 'ok' | 'empty' | 'not_a_school_email' | 'campus_not_open';

/**
 * A quick answer while the student is still on the screen. The backend decides again.
 * An unknown .edu address is a real school where BARTR is not open yet.
 */
export function checkSchoolEmail(email: string, campuses: readonly Campus[]): SchoolEmailAnswer {
  const address = email.trim().toLowerCase();
  if (address === '') return 'empty';
  const ending = /^[^@\s]+@([^@\s]+)$/.exec(address)?.[1];
  if (!ending) return 'not_a_school_email';
  const campus = campuses.find(({ email_endings }) => email_endings.includes(ending));
  if (campus?.is_open) return 'ok';
  return campus || ending.endsWith('.edu') ? 'campus_not_open' : 'not_a_school_email';
}
