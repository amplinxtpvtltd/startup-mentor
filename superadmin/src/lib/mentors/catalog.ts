/**
 * Lists a mentor profile is made of. The database stores the KEYS; people read the labels.
 *
 * Keep the keys and labels the same as in the Startup / Mentor app
 * (`mentor_startup/src/lib/startup/options.ts` and `src/lib/mentor/profile.ts`): both apps read the same rows.
 * Pure module: safe for server and browser code.
 */

/** Innovation domains (`mentors.domains`). */
const DOMAINS: Record<string, string> = {
  "laser-scanning": "3D Laser Scanning",
  "generative-design": "Generative Design",
  "ai-site-inspection": "AI Site Inspection",
  "carbon-accounting": "Carbon Accounting",
  "autonomous-machinery": "Autonomous Machinery",
  "modular-prefab": "Modular Prefabrication",
  "iot-sensors": "IoT Sensors",
  "safety-telematics": "Safety Telematics",
};

/** Startup stages a mentor prefers (`mentors.stages`). */
const STAGES: Record<string, string> = {
  idea: "Idea",
  prototype: "Prototype",
  mvp: "MVP",
  "early-revenue": "Early revenue",
  growth: "Growth",
};

/** Years of experience are stored as a range (`mentors.experience`). */
const EXPERIENCE: Record<string, string> = {
  "0-5": "Under 5 years",
  "5-10": "5–10 years",
  "10-15": "10–15 years",
  "15-20": "15–20 years",
  "20+": "20+ years",
};

export const DOMAIN_LABELS: readonly string[] = Object.values(DOMAINS);

/** Labels picked in the wizard → keys to store. Unknown labels are dropped (the rules already refused them). */
function keysOf(map: Record<string, string>, labels: readonly string[]): string[] {
  return Object.keys(map).filter((key) => labels.includes(map[key] ?? ""));
}
export const domainKeys = (labels: readonly string[]) => keysOf(DOMAINS, labels);
export const stageKeys = (labels: readonly string[]) => keysOf(STAGES, labels);

/** Stored domains as labels. "other" only means "I added my own" (those are in `other_domains`), so it is not shown. */
export function domainLabels(keys: readonly string[]): string[] {
  return keys.filter((key) => key !== "other").map((key) => DOMAINS[key] ?? key);
}

/** Whole years typed by the admin → the stored range. */
export function experienceBand(years: number): string {
  if (years < 5) return "0-5";
  if (years < 10) return "5-10";
  if (years < 15) return "10-15";
  return years < 20 ? "15-20" : "20+";
}
export const experienceLabel = (band: string | null): string => (band ? (EXPERIENCE[band] ?? band) : "");
