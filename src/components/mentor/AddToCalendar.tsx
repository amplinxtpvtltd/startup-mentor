"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { safeHttpsUrl } from "@/lib/safeUrl";

/** "20261208T113000Z": the time format Google Calendar uses (UTC). */
const googleStamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

export interface CalendarSession {
  /** Event title, e.g. "Mentoring: BuildTech Robotics - Product-market fit". */
  title: string;
  start: number;
  end: number;
  /** Meeting link from AmpliNxt. Only an https link is passed on. */
  link: string | null;
  /** Startup name, for the button's screen-reader label. */
  name: string;
}

/** Google Calendar "new event" page with the session filled in. URLSearchParams encodes every value. */
function googleUrl(session: CalendarSession, link: string | null): string {
  const query = new URLSearchParams({
    action: "TEMPLATE",
    text: session.title,
    dates: `${googleStamp(session.start)}/${googleStamp(session.end)}`,
    details: link ? `Join: ${link}` : "AmpliNxt will add the meeting link before the session.",
  });
  if (link) query.set("location", link);
  return `https://calendar.google.com/calendar/render?${query.toString()}`;
}

/** Outlook (work or school account) "new event" page with the session filled in. */
function outlookUrl(session: CalendarSession, link: string | null): string {
  const query = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: session.title,
    startdt: new Date(session.start).toISOString(),
    enddt: new Date(session.end).toISOString(),
    body: link ? `Join: ${link}` : "AmpliNxt will add the meeting link before the session.",
  });
  if (link) query.set("location", link);
  return `https://outlook.office.com/calendar/0/deeplink/compose?${query.toString()}`;
}

/**
 * "Add to calendar" button with a small menu: Google Calendar and Outlook (Mentor PRD M-16 / M-19).
 * Each item opens that calendar in a new tab with the session filled in; the mentor only clicks Save there.
 *
 * Privacy: the title, time and meeting link reach Google / Microsoft only when the mentor clicks an item.
 * The menu closes on an outside click, on Esc, and after picking an item.
 *
 * `label` shows the words next to the icon (otherwise icon only, with a tooltip). `full` makes it full width on phones.
 */
export function AddToCalendar({ session, label = false, full = false }: { session: CalendarSession; label?: boolean; full?: boolean }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const link = safeHttpsUrl(session.link);

  // While open: close on a click outside (capture phase, so it also runs when another menu stops the click) and on Esc.
  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => {
      if (!wrap.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const items = [
    { name: "Google Calendar", href: googleUrl(session, link) },
    { name: "Outlook", href: outlookUrl(session, link) },
  ];

  return (
    <div ref={wrap} className={`relative shrink-0 ${full ? "w-full sm:w-auto" : ""}`}>
      <button
        ref={button}
        type="button"
        title="Add to calendar"
        aria-label={`Add session with ${session.name} to calendar`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className={`inline-flex items-center justify-center gap-1.5 h-10 rounded-lg bg-surface-container-low text-primary-container text-label-md hover:bg-surface-container-high ${label ? "px-4" : "w-10"} ${full ? "w-full sm:w-auto" : ""}`}
      >
        <Icon name="calendar_add_on" size={20} />
        {label && <span>Add to calendar</span>}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full mt-1 w-56 py-1 bg-surface-card rounded-xl shadow-xl border border-border-subtle z-30">
          <p className="px-4 pt-2 pb-1 text-label-sm text-text-caption">Add to calendar</p>
          {items.map((item, index) => (
            <a
              key={item.name}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              role="menuitem"
              aria-label={`Add to ${item.name} (opens in a new tab)`}
              // Keyboard users land on the first item when the menu opens.
              ref={(element) => {
                if (index === 0) element?.focus();
              }}
              onClick={() => setOpen(false)}
              className="w-full px-4 py-2.5 text-body-md text-on-surface flex items-center justify-between gap-2 hover:bg-surface-container-low"
            >
              <span>{item.name}</span>
              <Icon name="open_in_new" size={16} className="text-text-caption" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
