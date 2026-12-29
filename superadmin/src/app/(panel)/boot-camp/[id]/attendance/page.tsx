/**
 * Boot Camp attendance (SA-15 / Screen 20, Superadmin PRD §6.5; prototype `boot-camp-attendance.html`).
 *
 * Server Component: checks the role, loads one session with its registered startups, works out the
 * status with one shared "now", and hands it to the client view (tick-boxes + Save attendance).
 * Unknown id → the route's not-found page ("This session was not found.").
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AttendanceView, type AttendanceRow } from "@/components/bootcamp/AttendanceView";
import { bootcampStatus } from "@/components/bootcamp/rules";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { getBootcampSession } from "@/lib/bootcamp";
import { currentTime, daysUntilIst } from "@/lib/datetime";

export const metadata: Metadata = { title: "Boot Camp attendance" };

export default async function BootCampAttendancePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSection("bootcamp");
  const { id } = await params;
  const bootcamp = await getBootcampSession(id);
  if (!bootcamp) notFound();

  const now = currentTime();
  // "Registered 5 days ago": IST calendar days before today (0 = today).
  const rows: AttendanceRow[] = bootcamp.registrations.map((r) => ({
    startupId: r.startupId,
    startupName: r.startupName,
    founderName: r.founderName,
    daysAgo: -daysUntilIst(r.registeredAt, now),
    attended: r.attended,
  }));

  return (
    <AttendanceView
      sessionId={bootcamp.id}
      topic={bootcamp.topic}
      startsAt={bootcamp.startsAt}
      status={bootcampStatus(bootcamp, now)}
      rows={rows}
      canEdit={canEdit(session.role, "bootcamp")}
    />
  );
}
