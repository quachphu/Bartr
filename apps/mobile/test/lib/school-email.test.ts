import { checkSchoolEmail } from '@/lib/school-email';

const campuses = [
  { name: 'First campus', is_open: true, email_endings: ['student.first.edu'] },
  { name: 'Second campus', is_open: false, email_endings: ['second.edu'] },
];

test.each([
  ['maya@student.first.edu', 'ok'],
  ['  Maya@STUDENT.first.edu ', 'ok'],
  ['', 'empty'],
  ['maya@mail.example', 'not_a_school_email'],
  ['maya', 'not_a_school_email'],
  ['maya@student.first.edu.fake.example', 'not_a_school_email'],
  ['maya@second.edu', 'campus_not_open'],
  ['maya@unknown-school.edu', 'campus_not_open'],
])('%s is %s', (email, answer) => {
  expect(checkSchoolEmail(email, campuses)).toBe(answer);
});
