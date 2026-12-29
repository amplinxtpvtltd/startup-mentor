/**
 * Support inbox rules (prototypes `support.html`, `support-detail.html`), shared by the
 * browser and the server.
 *
 * Plain functions with no React and no server code, so the page, the client form and the
 * server action read the SAME rule. The server action repeats every check.
 */
import type { SupportStatus } from "@/lib/status";
import type { SupportFilters, SupportSenderRole } from "@/lib/support";

/** What people read for each sender role. */
export const SENDER_ROLE_LABEL: Record<SupportSenderRole, string> = {
  mentor: "Mentor",
  startup: "Startup",
  investor: "Investor",
};

/** Longest reply (prototype: max 1000 characters). */
export const REPLY_MAX = 1000;

/** Reply check: required, at most 1000 characters. Returns the error text or null. */
export function checkReply(text: string): string | null {
  const t = text.trim();
  if (!t) return "Write a reply before sending.";
  if (t.length > REPLY_MAX) return `Use at most ${REPLY_MAX} characters.`;
  return null;
}

/** Filter choices, in the prototype's order and wording. */
export const STATUS_FILTER_OPTIONS: ReadonlyArray<{ value: SupportFilters["status"]; label: string }> = [
  { value: "all", label: "All" },
  { value: "open", label: "Open" },
  { value: "replied", label: "Replied" },
];
export const ROLE_FILTER_OPTIONS: ReadonlyArray<{ value: SupportFilters["role"]; label: string }> = [
  { value: "all", label: "All" },
  { value: "mentor", label: "Mentor" },
  { value: "startup", label: "Startup" },
];

/**
 * Reads the inbox filters from the address. Unknown values fall back to "all" / page 1,
 * so a hand-typed address can never reach the database with odd values.
 */
export function parseSupportFilters(params: { status?: string | string[]; role?: string | string[]; page?: string | string[] }): SupportFilters {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const status = one(params.status);
  const role = one(params.role);
  const page = Number.parseInt(one(params.page), 10);
  return {
    status: status === "open" || status === "replied" ? (status as SupportStatus) : "all",
    role: role === "mentor" || role === "startup" ? (role as SupportSenderRole) : "all",
    page: Number.isInteger(page) && page >= 1 && page <= 10_000 ? page : 1,
  };
}

/** Builds the query string for the filters (defaults are left out to keep the address short). */
export function supportQuery(filters: SupportFilters): string {
  const query = new URLSearchParams();
  if (filters.status !== "all") query.set("status", filters.status);
  if (filters.role !== "all") query.set("role", filters.role);
  if (filters.page > 1) query.set("page", String(filters.page));
  const text = query.toString();
  return text ? `?${text}` : "";
}

/**
 * Plain text for display (PRD §8 "sanitised before display").
 * React already escapes text, so HTML can never run. This also removes invisible control
 * characters and right-to-left override marks, which can be used to disguise text.
 */
export function plainText(value: string): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, "");
}

