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
  type ReactNode,
  type SubmitEvent,
} from 'react';

import { emptyForm, notSent, type FormState, type SendForm } from '@/lib/form-state';

import { Icon } from './icon';
import { Notice } from './notice';
import styles from './form.module.css';

const Errors = createContext<FormState['errors']>({});

/** A new message takes the focus, so a screen reader reads it and a phone scrolls to it. */
const focusOnce = (message: HTMLElement | null) => message?.focus();

type FormProps = { action: SendForm; button: string; children: ReactNode };

/** Sends the answers to our server. After a problem, every answer stays on the page. */
export function Form({ action, button, children }: FormProps) {
  const key = useRef<string | null>(null);
  const [state, send, isSending] = useActionState(async (before: FormState, data: FormData) => {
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
    startTransition(() => send(data));
  }

  return (
    <form action={send} onSubmit={submit} noValidate className={styles.form}>
      {state.problem && (
        <div key={state.attempt} ref={focusOnce} tabIndex={-1} role="alert">
          <Notice tone="error" {...state.problem} />
        </div>
      )}
      <Errors value={state.errors}>{children}</Errors>
      <div className={styles.trap} aria-hidden="true">
        <label>
          Fax
          <input name="company-fax" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <button type="submit" className="button" disabled={isSending}>
        {isSending ? 'One moment' : button}
      </button>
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
