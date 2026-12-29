/**
 * Monitoring address helpers (pure, used by the server page and the client panels).
 *
 * Tab, search, filters and page live in the address (`/monitoring?tab=session-feedback&mentor=…&page=2`),
 * so a refresh or a shared link opens the same view (CONVENTIONS §4.6). Values read from the address are
 * untrusted: they are cleaned here before they reach the API seam.
 */
import { isRecordId } from "@/lib/ids";
import { adminRoutes } from "@/lib/routes";

/** Tabs that work. "startups" has no screen yet (shown greyed, as in the prototype). */
export type MonitoringTab = "mentors" | "session-feedback";

/** Everything the address can carry. Empty / missing = default. */
export interface MonitoringQuery {
  tab: MonitoringTab;
  q?: string;
  mentor?: string;
  startup?: string;
  rating?: number;
  page?: number;
}

/** Longest search text (browser `maxLength`; cut again here). */
export const SEARCH_MAX = 80;
const PAGE_MAX = 10_000;

/** First value of a search param (Next.js gives string | string[] | undefined). */
function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Cleans the raw search params of the Monitoring page. Unknown or bad values fall back to defaults. */
export function parseMonitoringQuery(raw: Record<string, string | string[] | undefined>): MonitoringQuery & { page: number } {
  const tab: MonitoringTab = first(raw.tab) === "session-feedback" ? "session-feedback" : "mentors";
  const q = (first(raw.q) ?? "").trim().slice(0, SEARCH_MAX);
  // Mentor / startup filters must be plain server-issued ids (shared rule in `@/lib/ids`).
  const id = (value: string | undefined) => (isRecordId(value) ? value : undefined);
  const ratingNumber = Number(first(raw.rating));
  const pageNumber = Number(first(raw.page));
  return {
    tab,
    q: q || undefined,
    mentor: id(first(raw.mentor)),
    startup: id(first(raw.startup)),
    rating: Number.isInteger(ratingNumber) && ratingNumber >= 1 && ratingNumber <= 5 ? ratingNumber : undefined,
    page: Number.isInteger(pageNumber) && pageNumber >= 1 && pageNumber <= PAGE_MAX ? pageNumber : 1,
  };
}

/** Builds the Monitoring address for a view; leaves out defaults so links stay short. */
export function monitoringHref(query: MonitoringQuery): string {
  const extra = new URLSearchParams();
  if (query.q) extra.set("q", query.q);
  if (query.mentor) extra.set("mentor", query.mentor);
  if (query.startup) extra.set("startup", query.startup);
  if (query.rating) extra.set("rating", String(query.rating));
  if (query.page && query.page > 1) extra.set("page", String(query.page));
  const rest = extra.toString();
  return rest ? `${adminRoutes.monitoring(query.tab)}&${rest}` : adminRoutes.monitoring(query.tab);
}
