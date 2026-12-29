/**
 * Words the Applications screens show for values that are not statuses (round names and
 * results, "2 days ago", "Startup (Founder)", onboarding document summary), plus the
 * status labels used in filters. Status labels and colours themselves live in `@/lib/status`
 * (`REVIEW_STATUS`, `ROUND_STATUS`) so every page shows them the same way.
 * Plain data and pure helpers: safe for server and client files (prototype `applications.html`).
 */
import { daysUntilIst } from "@/lib/datetime";
import { adminRoutes } from "@/lib/routes";
import { APPLICATION_STATUS, REVIEW_STATUS } from "@/lib/status";
import { ONBOARDING_DOC_KINDS, ONBOARDING_DOC_NAME, type DecisionFilter, type OnboardingRow, type ReviewStatus, type RoundKind, type RoundResult } from "./types";

/**
 * Words for the keys a startup picks at registration. Same lists as
 * `mentor_startup/src/lib/startup/options.ts`: change both together.
 */
const OPTIONS = {
  category: {
    "bim-digital-twin": "BIM & Digital Twin",
    "robotics-automation": "Construction Robotics & Automation",
    "materials-sustainability": "Green Materials & Sustainability",
    "supply-chain-prefab": "Supply Chain & Modular Prefab",
    "project-management": "Project Management Software",
    "safety-field": "Jobsite Safety & Field Tech",
  },
  domain: {
    "laser-scanning": "3D Laser Scanning",
    "generative-design": "Generative Design",
    "ai-site-inspection": "AI Site Inspection",
    "carbon-accounting": "Carbon Accounting",
    "autonomous-machinery": "Autonomous Machinery",
    "modular-prefab": "Modular Prefabrication",
    "iot-sensors": "IoT Sensors",
    "safety-telematics": "Safety Telematics",
  },
  stage: { idea: "Idea", prototype: "Prototype", mvp: "MVP", "early-revenue": "Early revenue", growth: "Growth" },
  funding: {
    bootstrapped: "Bootstrapped / unfunded",
    "angel-preseed": "Angel & pre-seed",
    "seed-pre-a": "Seed & pre-Series A",
    "series-a": "Series A",
    "series-b-plus": "Series B and later",
    listed: "Listed",
    other: "Other (grants, debt, deals)",
  },
} as const;

/** The words of one key. A key added later in the startup app shows as it is stored. */
export function optionLabel(kind: keyof typeof OPTIONS, key: string): string {
  return (OPTIONS[kind] as Record<string, string>)[key] ?? key;
}
export const domainLabel = (key: string) => optionLabel("domain", key);

/** Address that opens the new file of a document change (`profile-edits/[id]/document/route.ts`). */
export function profileEditDocumentHref(editId: string, download = false): string {
  return `${adminRoutes.profileEdit(editId)}/document${download ? "?download=1" : ""}`;
}

/** Words for any review status (filter options, badges). */
export function reviewStatusLabel(status: ReviewStatus): string {
  return REVIEW_STATUS[status].label;
}

/** Words for the Decision filter ("Pending" = no decision yet). */
export function decisionLabel(value: DecisionFilter): string {
  return value === "pending" ? "Pending" : APPLICATION_STATUS[value].label;
}

export const ROUND_RESULT_LABEL: Record<RoundResult, string> = {
  qualified: "Qualified",
  not_qualified: "Not qualified",
};

export const ROUND_NAME: Record<RoundKind, string> = { primary: "Primary", secondary: "Secondary" };

/** "Today", "1 day ago", "3 days ago" on IST calendar days (prototype wording). */
export function daysAgo(ms: number, now: number, today = "Today"): string {
  const days = Math.max(0, -daysUntilIst(ms, now));
  return days === 0 ? today : days === 1 ? "1 day ago" : `${days} days ago`;
}

/** "Startup (Founder)", as every list row shows it. */
export function startupWithFounder(startupName: string, founderName: string): string {
  return founderName ? `${startupName} (${founderName})` : startupName;
}

/** One line describing where a startup's signed documents are (Onboarding tab). */
export function onboardingDocsText(row: OnboardingRow): string {
  const { agreement, terms } = row.docs;
  if (!agreement && !terms) return "Not received yet";
  if (agreement?.status === "verified" && terms?.status === "verified") return "Both verified";
  const rejected = ONBOARDING_DOC_KINDS.filter((k) => row.docs[k]?.status === "rejected").map((k) => ONBOARDING_DOC_NAME[k]);
  if (rejected.length > 0) return `Re-upload requested: ${rejected.join(" and ")}`;
  const uploaded = ONBOARDING_DOC_KINDS.filter((k) => row.docs[k]).map((k) => ONBOARDING_DOC_NAME[k]);
  return `${uploaded.join(" and ")} received`;
}

/** Verify is possible once both signed documents were sent and nothing is decided yet. */
export function canVerifyOnboarding(row: Pick<OnboardingRow, "docs" | "status">): boolean {
  return row.status === "pending" && row.docs.agreement?.status === "pending" && row.docs.terms?.status === "pending";
}
