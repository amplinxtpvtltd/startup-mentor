import type { Assignment, AssignmentStatus } from "@/lib/mentor/types";

/** The tab to open on Startup requests: the one in the address if valid, else New (or Active when nothing is new but something is active). */
export function pickInitialTab(requested: string | undefined, assignments: Assignment[]): AssignmentStatus {
  if (requested === "new" || requested === "active" || requested === "ended") return requested;
  return assignments.some((a) => a.status === "new") || assignments.length === 0 ? "new" : "active";
}
