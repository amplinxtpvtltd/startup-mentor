/**
 * Boot Camp (SA-15 / Screen 19, Superadmin PRD §6.5; prototype `boot-camp.html`).
 *
 * Server Component: checks the role, loads the sessions, works out each status with one shared
 * "now" (Draft · Published · Completed) and hands the list to the client view, which draws the
 * table (website) / cards (mobile) and the Create session pop-up (Screen 19a).
 */
import type { Metadata } from "next";
import { BootcampView, type BootcampRow } from "@/components/bootcamp/BootcampView";
import { bootcampStatus, istDateInput } from "@/components/bootcamp/rules";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { listBootcampSessions } from "@/lib/bootcamp";
import { currentTime } from "@/lib/datetime";

export const metadata: Metadata = { title: "Boot Camp" };

export default async function BootCampPage() {
  const session = await requireSection("bootcamp");
  const sessions = await listBootcampSessions();
  const now = currentTime();

  // Only what the screen needs goes to the browser (status is worked out here, once).
  const rows: BootcampRow[] = sessions.map((s) => ({
    id: s.id,
    topic: s.topic,
    startsAt: s.startsAt,
    registeredCount: s.registeredCount,
    status: bootcampStatus(s, now),
  }));

  return <BootcampView rows={rows} canEdit={canEdit(session.role, "bootcamp")} today={istDateInput(now)} />;
}
