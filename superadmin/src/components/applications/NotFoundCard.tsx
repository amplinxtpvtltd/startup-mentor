import Link from "next/link";

/**
 * "Not found" box of the Applications detail pages (prototype `#not-found` block):
 * shown by each page's `not-found.tsx` when the id in the address matches nothing.
 */
export function NotFoundCard({ text, backHref, backLabel }: { text: string; backHref: string; backLabel: string }) {
  return (
    <div className="max-w-5xl">
      <h1 className="sr-only">Not found</h1>
      <div className="bg-surface-card rounded-xl border border-border-subtle p-10 flex flex-col items-center text-center gap-3">
        <h2 className="text-title text-text-heading">{text}</h2>
        <Link
          href={backHref}
          className="h-11 px-4 rounded-lg border border-primary-container text-primary-container text-label-md inline-flex items-center hover:bg-primary-soft"
        >
          {backLabel}
        </Link>
      </div>
    </div>
  );
}
