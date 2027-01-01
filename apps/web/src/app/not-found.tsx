import Link from 'next/link';

/** Figma: 05 Website, "Page not found" (98:10685). */
export default function NotFoundPage() {
  return (
    <div className="message-page">
      <h1 className="text-h1">We could not find this page</h1>
      <p className="text-body-lg muted">
        The link may have expired, or the item may already have a new owner.
      </p>
      <Link href="/early-access" className="button">
        Join early access
      </Link>
    </div>
  );
}
