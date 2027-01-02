import { type ApplicationFor, questionsOf } from './roles.ts';

export const places = ['On campus', 'Remote', 'Both'] as const;
export const yesOrNo = ['Yes', 'No'] as const;
/** The service behind our website takes at most 4.5 MB in one request. */
export const largestResume = 4_000_000;

const textOf = (data: FormData, name: string): string => {
  const value = data.get(name);
  return typeof value === 'string' ? value.trim() : '';
};
export const sizeOf = (bytes: number) =>
  bytes < 1_000_000
    ? `${String(Math.max(1, Math.round(bytes / 1000)))} KB`
    : `${(bytes / 1_000_000).toFixed(1)} MB`;

/** Reads the answers. The page uses it before the review, and our server again before it sends. */
export function readApplication(role: ApplicationFor, data: FormData) {
  const { question } = questionsOf(role);
  const given = (name: string, longest = 100) => textOf(data, name).slice(0, longest);
  const resume = data.get('resume');
  const answers = {
    firstName: given('first-name'),
    lastName: given('last-name'),
    email: given('email', 200),
    phone: given('phone', 40),
    link: given('link', 300),
    question,
    answer: given('answer', 2000),
    place: given('place'),
    start: given('start'),
    isAdult: given('adult'),
    mayWork: given('may-work'),
    mayContact: given('may-contact') === 'yes',
    resume: resume instanceof File && resume.size > 0 ? resume : null,
  };

  const errors: Record<string, string> = {};
  if (!answers.firstName) errors['first-name'] = 'Please enter your first name.';
  if (!answers.lastName) errors['last-name'] = 'Please enter your last name.';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(answers.email)) {
    errors.email = 'Please enter a complete email, for example name@example.com.';
  }
  if (!answers.resume) {
    errors.resume = 'Please add your resume.';
  } else if (answers.resume.size > largestResume || !/\.(pdf|docx)$/i.test(answers.resume.name)) {
    errors.resume =
      'This file could not be used. Please choose a PDF or Word (DOCX) file of up to 4 MB.';
  }
  if (!answers.answer) errors.answer = 'Please write a short answer.';
  if (!places.some((place) => place === answers.place)) {
    errors.place = 'Please choose one answer.';
  }
  if (!answers.start) errors.start = 'Please tell us when you could begin.';
  for (const [name, answer] of [
    ['adult', answers.isAdult],
    ['may-work', answers.mayWork],
  ] as const) {
    if (!yesOrNo.some((option) => option === answer)) errors[name] = 'Please choose one answer.';
  }
  if (given('read') !== 'yes') errors.read = 'Please read how we use your application.';
  return { answers, errors };
}
