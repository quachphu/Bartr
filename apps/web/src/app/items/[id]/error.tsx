'use client';

/** Our backend is away for a moment. The link itself is good. */
export default function ItemProblem({ reset }: { reset: () => void }) {
  return (
    <div className="message-page">
      <h1 className="text-h1">We could not load this item</h1>
      <p className="text-body-lg muted">Please wait a moment, and then try again.</p>
      <button type="button" className="button" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
