/**
 * PROTOTYPE ONLY – remove before release
 *
 * Fake mentor directory and the startup's mentor connections, ported from
 * code/startup/mentors-data.js. All names are fictional. Used by the Mentors
 * list, Mentor profile and Mentoring sessions screens.
 *
 * Pure data, no browser code: a Server Component can read it. Changes the demo
 * user made (withdrawn or new requests) are kept in localStorage by the helpers
 * at the bottom, which only client components may call.
 *
 * Production: mentors and requests come from the API (admin-managed lists).
 */
import { readStored, writeStored } from "@/lib/storage";
import type { MentorProfileData, MentorsData } from "@/lib/startup/mentors";
import type { EngagementModel, Mentor, MentorRequest, ModelBadge } from "@/lib/startup/mentorTypes";

/** Filter options (production: lists managed by AmpliNxt admins). */
export const EXPERTISE = ["Product & engineering", "BIM & digital twin", "Go-to-market & sales", "Fundraising", "Finance & pricing", "Legal & contracts", "Site safety & robotics", "Precast & modular"];
export const DOMAINS = ["Commercial buildings", "Housing", "Infrastructure", "Industrial"];

/** Badge colours (PRD S-13): Pro bono green, Paid blue, Equity purple. */
export const MODEL_BADGES: Record<EngagementModel, ModelBadge> = {
  probono: { label: "Pro bono", className: "bg-status-success/10 text-status-success", dotClassName: "bg-status-success" },
  paid: { label: "Paid", className: "bg-surface-container-high text-primary-container", dotClassName: "bg-primary-container" },
  equity: { label: "Equity", className: "bg-purple-50 text-purple-700", dotClassName: "bg-purple-600" },
};

/** Mentorship agreement terms shown on every profile (production: set by AmpliNxt per mentor). */
export const AGREEMENT_TERMS = [
  "Sessions are advisory only, not formal consulting or legal sign-off.",
  "Share your questions and any material before each session.",
  "Information shared in sessions is kept confidential by both sides.",
  "Give at least 24 hours notice to reschedule a session.",
];
/** One extra line per engagement model. */
export const MODEL_TERM: Record<EngagementModel, string> = {
  probono: "No fee: this mentor offers time free to onboarded startups.",
  paid: "Fees are agreed with the mentor before the first session.",
  equity: "Any equity arrangement is agreed separately and needs AmpliNxt approval.",
};

/** The directory. The order is the "Recommended" sort order. */
export const MENTORS: Mentor[] = [
  { id: "rahul-desai", name: "Rahul Desai", title: "Product and engineering advisor", years: 15, expertise: ["Product & engineering", "BIM & digital twin", "Go-to-market & sales"], domains: ["Commercial buildings", "Infrastructure"], model: "probono", hours: 6, bio: "Rahul has built and scaled software products for construction teams for 15 years. He helps founders shape product architecture, plan integrations with BIM tools and prepare for their first enterprise pilots.", skills: ["Product architecture", "BIM integrations", "API design", "Pilot planning", "Engineering hiring"] },
  { id: "neha-joshi", name: "Neha Joshi", title: "Fundraising and pitch mentor", years: 12, expertise: ["Fundraising", "Finance & pricing", "Go-to-market & sales"], domains: ["Infrastructure", "Housing"], model: "equity", hours: 4, bio: "Neha works with early-stage startups on fundraising. She reviews pitch decks and financial models, and helps founders prepare for investor conversations.", skills: ["Pitch decks", "Financial models", "Investor readiness", "Valuation basics", "Data room prep"] },
  { id: "anil-mehta", name: "Anil Mehta", title: "Director, precast manufacturing", years: 18, expertise: ["Precast & modular", "Site safety & robotics", "Product & engineering"], domains: ["Housing", "Industrial"], model: "probono", hours: 6, bio: "Anil has 18 years of experience in precast manufacturing and modular construction. He advises founders on factory-built construction, supply chains and moving from pilot to production.", skills: ["Precast systems", "Modular assembly", "Factory set-up", "Supply chain", "Quality checks", "Yard logistics"] },
  { id: "meera-iyer", name: "Meera Iyer", title: "Finance mentor for early-stage startups", years: 14, expertise: ["Finance & pricing", "Fundraising"], domains: ["Commercial buildings", "Housing"], model: "paid", hours: 4, bio: "Meera helps startups understand their numbers: unit economics, pricing and cash planning, so they can make clear decisions as they grow.", skills: ["Unit economics", "Pricing", "Cash-flow planning", "Budgeting"] },
  { id: "kavita-rao", name: "Kavita Rao", title: "Legal advisor, construction contracts", years: 16, expertise: ["Legal & contracts", "Go-to-market & sales"], domains: ["Infrastructure", "Industrial"], model: "paid", hours: 3, bio: "Kavita advises on construction contracts and pilot agreements. She helps founders understand risk, liability and IP terms before they sign with site partners.", skills: ["Pilot agreements", "Contract review", "IP basics", "Liability terms"] },
  { id: "imran-shaikh", name: "Imran Shaikh", title: "Site safety engineer", years: 20, expertise: ["Site safety & robotics", "Product & engineering", "Precast & modular"], domains: ["Infrastructure", "Industrial"], model: "probono", hours: 8, bio: "Imran has 20 years of site safety experience. He helps founders test robotics and field products safely and meet site safety rules.", skills: ["Site safety plans", "Robotics on site", "Safety compliance", "Field testing"] },
  { id: "rohan-gupta", name: "Rohan Gupta", title: "BIM consultant", years: 11, expertise: ["BIM & digital twin", "Product & engineering"], domains: ["Commercial buildings"], model: "paid", hours: 5, bio: "Rohan is a BIM consultant who helps teams with model coordination, clash detection and data handover.", skills: ["Model coordination", "Clash detection", "Data handover", "BIM standards"] },
  { id: "sanjana-kulkarni", name: "Sanjana Kulkarni", title: "Growth advisor for B2B startups", years: 13, expertise: ["Go-to-market & sales", "Finance & pricing"], domains: ["Commercial buildings", "Housing"], model: "equity", hours: 4, bio: "Sanjana helps B2B startups find their first customers, build a sales pipeline and price their offer.", skills: ["Customer discovery", "Sales pipeline", "Positioning", "Pricing"] },
  { id: "deepa-nair", name: "Deepa Nair", title: "Venture advisor", years: 17, expertise: ["Fundraising", "Legal & contracts", "Finance & pricing"], domains: ["Infrastructure"], model: "probono", hours: 5, bio: "Deepa advises founders preparing for institutional rounds, from investor lists to term sheets.", skills: ["Fundraising plan", "Investor lists", "Term sheets", "Board basics"] },
];

/** Finds a mentor by id. */
export function findMentor(id: string): Mentor | undefined {
  return MENTORS.find((m) => m.id === id);
}

/** ISO text of the day `n` days ago (demo dates never look old). */
function daysAgoIso(n: number, now: number): string {
  return new Date(now - n * 86_400_000).toISOString();
}

/**
 * Default demo connections: 2 mentors connected, matching the onboarded dashboard.
 * A startup never asks for a mentor to be assigned (decided 11 Dec 2026). It only
 * requests SESSIONS; when AmpliNxt accepts the first session the mentor is
 * assigned and shows here as `accepted` ("Connected since <date>").
 */
export function defaultMentorRequests(now: number = Date.now()): Record<string, MentorRequest> {
  return {
    "rahul-desai": { status: "accepted", focus: "Product architecture", sentAt: daysAgoIso(20, now) },
    "neha-joshi": { status: "accepted", focus: "Fundraising and pitch deck", sentAt: daysAgoIso(16, now) },
  };
}

/** The data the Mentors pages load. */
export function buildDemoMentors(now: number): MentorsData {
  return { preparedAt: now, mentors: MENTORS, expertise: EXPERTISE, domains: DOMAINS, connections: defaultMentorRequests(now) };
}

/** The data of one mentor's profile page, or null for an unknown id. */
export function buildDemoMentorProfile(id: string, now: number): MentorProfileData | null {
  const mentor = findMentor(id);
  if (!mentor) return null;
  return { preparedAt: now, mentor, terms: [...AGREEMENT_TERMS, MODEL_TERM[mentor.model]], connection: defaultMentorRequests(now)[id] };
}

// ---- Browser-only helpers: changes the demo user made are saved here and merged over the defaults ----
const REQUESTS_KEY = "mentors.requests";

/** Defaults merged with the user's changes. `null` in storage means "removed" (e.g. withdrawn). Client components only. */
export function readMentorRequests(now: number = Date.now()): Record<string, MentorRequest> {
  const changes = readStored<Record<string, MentorRequest | null>>(REQUESTS_KEY, {});
  const result = defaultMentorRequests(now);
  for (const [id, change] of Object.entries(changes)) {
    if (change === null) delete result[id];
    else result[id] = change;
  }
  return result;
}

/** Saves one change. `null` removes the request. Client components only. */
export function saveMentorRequest(id: string, request: MentorRequest | null): void {
  const changes = readStored<Record<string, MentorRequest | null>>(REQUESTS_KEY, {});
  changes[id] = request;
  writeStored(REQUESTS_KEY, changes);
}
