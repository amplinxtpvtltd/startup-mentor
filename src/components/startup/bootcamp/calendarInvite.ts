import { sessionEnd } from "@/lib/startup/bootcamp";

/**
 * Builds an .ics calendar file for a boot camp session and saves it. The file is
 * made in the browser, so nothing leaves the device.
 *
 * Every piece of text goes through `clean`, which removes the characters that
 * have a meaning inside an .ics file (comma, semicolon, backslash, line breaks),
 * so a session title can never inject extra calendar fields.
 */
const clean = (text: string) => text.replace(/[,;\\\r\n]/g, " ");

/** "20261221T113000Z": the format .ics files use for times. */
const utc = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

export function downloadSessionIcs(session: { id: string; title: string; at: number; minutes: number }): void {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//AECO Collective//Startup Portal//EN",
    "BEGIN:VEVENT",
    `UID:bootcamp-${clean(session.id)}-${session.at}@aeco-collective.example`,
    `DTSTAMP:${utc(Date.now())}`,
    `DTSTART:${utc(session.at)}`,
    `DTEND:${utc(sessionEnd(session))}`,
    `SUMMARY:AECO Boot Camp — ${clean(session.title)}`,
    "DESCRIPTION:Online. Join from Boot Camp in the AECO Collective portal.",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const link = document.createElement("a");
  const url = URL.createObjectURL(new Blob([lines], { type: "text/calendar" }));
  link.href = url;
  link.download = `aeco-bootcamp-${clean(session.id)}.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
