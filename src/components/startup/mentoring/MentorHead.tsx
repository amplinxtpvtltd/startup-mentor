import Link from "next/link";
import { startupRoutes } from "@/lib/portal/routes";
import type { MentorSummary } from "@/lib/startup/mentoring";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((word) => word[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

/**
 * Avatar (initials), mentor name and a small line under it. The name links to the mentor's
 * profile, except where the whole row is a button (`asLink={false}`: a link inside a button is not allowed).
 */
export function MentorHead({ mentor, sub, asLink = true }: { mentor: MentorSummary | undefined; sub?: string; asLink?: boolean }) {
  const name = mentor?.name ?? "Mentor";
  return (
    <div className="flex items-center gap-3 min-w-0">
      <span className="w-12 h-12 rounded-full bg-surface-container text-primary-container text-title flex items-center justify-center shrink-0">{initials(name)}</span>
      <div className="min-w-0">
        {asLink && mentor ? (
          <Link href={startupRoutes.mentor(mentor.id)} className="block text-title text-text-heading hover:text-primary-container truncate">
            {name}
          </Link>
        ) : (
          <span className="block text-title text-text-heading truncate">{name}</span>
        )}
        <p className="text-body-sm text-text-caption truncate">{sub ?? mentor?.title ?? ""}</p>
      </div>
    </div>
  );
}
