/** What a form shows after an attempt. `errors` has one sentence for each field that needs attention. */
export type FormState = {
  readonly attempt: number;
  readonly problem?: { readonly title: string; readonly text: string };
  readonly errors: Readonly<Record<string, string>>;
  /** The answers that the visitor reads once more before sending. Only in the browser. */
  readonly review?: FormData;
};
export type SendForm = (before: FormState, data: FormData) => Promise<FormState>;

export const emptyForm: FormState = { attempt: 0, errors: {} };

const words = [
  'No',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
];

export function needsAttention(before: FormState, errors: Record<string, string>): FormState {
  const count = Object.keys(errors).length;
  return {
    attempt: before.attempt + 1,
    errors,
    problem: {
      title: `${words[count] ?? String(count)} ${count === 1 ? 'answer needs' : 'answers need'} your attention`,
      text: 'Nothing was sent. Please correct the marked answers.',
    },
  };
}

export const notSent = (before: FormState, title: string, text: string): FormState => ({
  attempt: before.attempt + 1,
  errors: {},
  problem: { title, text },
});
