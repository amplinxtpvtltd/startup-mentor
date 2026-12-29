/**
 * Small pills of the Users list. The account status pill is the shared
 * <StatusBadge kind="user" status={...} /> (labels and colours in `@/lib/status`).
 */
import { Badge } from "@/components/ui/Badge";
import { USER_ROLE, type UserRole } from "@/lib/users/model";

/** Role pill: Startup (blue) · Mentor (grey) · Investor (amber), as in the prototype. */
export function RolePill({ role }: { role: UserRole }) {
  return <Badge tone={USER_ROLE[role].tone}>{USER_ROLE[role].label}</Badge>;
}

/** Round avatar with the person's initials (decoration: the name is next to it). */
export function Avatar({ text }: { text: string }) {
  return (
    <span aria-hidden="true" className="w-9 h-9 rounded-full bg-primary-soft text-primary-container text-label-sm flex items-center justify-center shrink-0">
      {text}
    </span>
  );
}
