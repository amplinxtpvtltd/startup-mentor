/**
 * Saves an .ics calendar file ("Add to calendar") for one event. The file is made in the
 * browser, so nothing leaves the device.
 *
 * Every piece of text goes through `clean`, which removes the characters that have a meaning
 * inside an .ics file (comma, semicolon, backslash, line breaks), so a title typed by a user
 * can never inject extra calendar fields.
 */
const clean = (text: string) => text.replace(/[,;\\\r\n]/g, " ");

/** "20261221T113000Z": the format .ics files use for times. */
const utc = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

export interface CalendarEvent {
  /** Stable id of the event (letters, digits, dashes). */
  id: string;
  title: string;
  description: string;
  /** Start and end, milliseconds (UTC). */
  start: number;
  end: number;
  /** File name without ".ics". */
  fileName: string;
}

export function downloadCalendarEvent(event: CalendarEvent): void {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//AECO Collective//Portal//EN",
    "BEGIN:VEVENT",
    `UID:${clean(event.id)}@aeco-collective.example`,
    `DTSTAMP:${utc(Date.now())}`,
    `DTSTART:${utc(event.start)}`,
    `DTEND:${utc(event.end)}`,
    `SUMMARY:${clean(event.title)}`,
    `DESCRIPTION:${clean(event.description)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const link = document.createElement("a");
  const url = URL.createObjectURL(new Blob([lines], { type: "text/calendar" }));
  link.href = url;
  link.download = `${clean(event.fileName).replace(/\s+/g, "-")}.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
