'use client';

import { contactEmail } from '@bartr/content';
import { unstable_rethrow } from 'next/navigation';
import {
  createContext,
  startTransition,
  useActionState,
  useContext,
  useId,
  useRef,
  useState,
  type ReactNode,
  type SubmitEvent,
} from 'react';

import { sizeOf } from '@/lib/application';
import {
  emptyForm,
  needsAttention,
  notSent,
  type FormState,
  type SendForm,
} from '@/lib/form-state';

import { Icon } from './icon';
import { Notice } from './notice';
import styles from './form.module.css';

const Errors = createContext<FormState['errors']>({});

/** A new message takes the focus, so a screen reader reads it and a phone scrolls to it. */
const focusOnce = (message: HTMLElement | null) => message?.focus();

/** With a review, the visitor reads the answers once more before anything is sent. */
type ReviewStep = {
  button: string;
  change: string;
  check: (data: FormData) => Record<string, string>;
  show: (data: FormData) => ReactNode;
};
type FormProps = { action: SendForm; button: string; review?: ReviewStep; children: ReactNode };

/** Sends the answers to our server. After a problem, every answer stays on the page. */
export function Form({ action, button, review, children }: FormProps) {
  const key = useRef<string | null>(null);
  const [state, send, isSending] = useActionState(async (before: FormState, data: FormData) => {
    if (review && data.get('step') === 'answers') {
      const errors = review.check(data);
      if (Object.keys(errors).length > 0) return needsAttention(before, errors);
      return { attempt: before.attempt + 1, errors, review: data };
    }
    if (data.get('step') === 'change') return { attempt: before.attempt + 1, errors: {} };
    try {
      return await action(before, data);
    } catch (problem) {
      // Next.js opens the next page with an exception of its own.
      unstable_rethrow(problem);
      return notSent(
        before,
        'We could not send this',
        `Please check your connection and try again, or write to ${contactEmail}.`,
      );
    }
  }, emptyForm);

  /** React empties a form after its action. Starting the action ourselves keeps the answers. */
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    key.current ??= crypto.randomUUID();
    data.set('key', key.current);
    const pressed = (event.nativeEvent as globalThis.SubmitEvent).submitter;
    data.set(
      'step',
      pressed?.getAttribute('value') ?? (review && !state.review ? 'answers' : 'send'),
    );
    startTransition(() => send(data));
  }

  return (
    <form action={send} onSubmit={submit} noValidate className={styles.form}>
      {state.problem && (
        <div key={state.attempt} ref={focusOnce} tabIndex={-1} role="alert">
          <Notice tone="error" {...state.problem} />
        </div>
      )}
      {review && state.review && (
        <div key={state.attempt} ref={focusOnce} tabIndex={-1} className={styles.review}>
          {review.show(state.review)}
        </div>
      )}
      {/* Hidden and not removed, so every answer and the chosen file stay. */}
      <div hidden={state.review !== undefined} className={styles.answers}>
        <Errors value={state.errors}>{children}</Errors>
      </div>
      <div className={styles.trap} aria-hidden="true">
        <label>
          Fax
          <input name="company-fax" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <button type="submit" className="button" disabled={isSending}>
        {isSending ? 'One moment' : review && !state.review ? review.button : button}
      </button>
      {review && state.review && (
        <button type="submit" value="change" className="button button-outline" disabled={isSending}>
          {review.change}
        </button>
      )}
    </form>
  );
}

type FieldProps = {
  name: string;
  label: string;
  help?: string;
  optional?: boolean;
  long?: boolean;
  placeholder?: string;
  type?: 'email' | 'text';
  autoComplete?: string;
  inputMode?: 'numeric';
  maxLength?: number;
};

export function Field({
  name,
  label,
  help,
  optional,
  long,
  maxLength = 200,
  ...input
}: FieldProps) {
  const id = useId();
  const error = useContext(Errors)[name];
  const shared = {
    id,
    name,
    maxLength,
    required: !optional,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error || help ? `${id}-help` : undefined,
    className: 'text-body',
  };
  return (
    <div className={styles.field}>
      <label htmlFor={id} className="text-label">
        {label}
        {optional && ', optional'}
      </label>
      <div className={styles.box}>
        {long ? (
          <textarea {...shared} rows={4} placeholder={input.placeholder} />
        ) : (
          <input {...shared} {...input} />
        )}
        {error && <Icon name="alert" size={20} />}
      </div>
      <Explanation id={id} error={error} help={help} />
    </div>
  );
}

function Explanation({ id, error, help }: { id: string; error?: string; help?: string }) {
  if (!error && !help) return null;
  return (
    <p id={`${id}-help`} className={`text-small ${error ? styles.error : 'muted'}`}>
      {error ?? help}
    </p>
  );
}

type FileFieldProps = {
  name: string;
  label: string;
  accept: string;
  invitation: string;
  help: string;
};

/** The whole box is the file input of the browser, so dragging, clicking and the keyboard all work. */
export function FileField({ name, label, accept, invitation, help }: FileFieldProps) {
  const id = useId();
  const error = useContext(Errors)[name];
  const [file, setFile] = useState<File | null>(null);
  return (
    <div className={styles.field}>
      <label htmlFor={id} className="text-label">
        {label}
      </label>
      <div className={`${styles.file} ${error ? styles.wrongFile : ''}`}>
        <Icon name={file ? 'check' : 'plus'} />
        <p className="text-label">{file ? file.name : invitation}</p>
        <p className="text-small muted">{file ? sizeOf(file.size) : help}</p>
        <span className="button button-outline">
          {file ? 'Choose another file' : 'Choose a file'}
        </span>
        <input
          id={id}
          type="file"
          name={name}
          accept={accept}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-help`}
          onChange={({ target }) => setFile(target.files?.[0] ?? null)}
        />
      </div>
      <Explanation id={id} error={error} help={help} />
    </div>
  );
}

type ChoiceProps = { name: string; label: string; options: readonly string[] };

/** A few short answers, of which the visitor selects one. */
export function Choice({ name, label, options }: ChoiceProps) {
  const id = useId();
  const error = useContext(Errors)[name];
  return (
    <fieldset className={styles.choice} aria-describedby={error ? `${id}-help` : undefined}>
      <legend className="text-label">{label}</legend>
      <div>
        {options.map((option) => (
          <label key={option} className="text-label">
            <input type="radio" name={name} value={option} />
            {option}
          </label>
        ))}
      </div>
      <Explanation id={id} error={error} />
    </fieldset>
  );
}

export function Check({ name, label }: { name: string; label: string }) {
  const id = useId();
  const error = useContext(Errors)[name];
  return (
    <div className={styles.field}>
      <label className={`text-body ${styles.check}`}>
        <input
          type="checkbox"
          name={name}
          value="yes"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-help` : undefined}
        />
        {label}
      </label>
      <Explanation id={id} error={error} />
    </div>
  );
}
