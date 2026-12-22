/**
 * PROTOTYPE ONLY – remove before release
 *
 * Fake startup profile and the "key edits waiting for approval" behaviour, ported
 * from code/startup/profile.html and profile-edit.html. Names are fictional.
 *
 * The demo keeps the profile, the pending requests and the last-saved time in
 * browser storage ("aeco.profile.data", "aeco.profile.pending", "aeco.profile.savedAt").
 * The registration wizard writes "aeco.profile.data" when a startup submits, so what a
 * startup typed in registration shows here. Production keeps all of this on the server.
 */
import { DAY } from "@/lib/datetime";
import { CATEGORIES, STAGES } from "@/lib/startup/options";
import {
  DOC_RULES,
  type PendingChange,
  type ProfileData,
  type ProfileEdits,
  type SaveResult,
  type StartupProfile,
  type StoredDoc,
} from "@/lib/startup/profile";
import { readStored, writeStored } from "@/lib/storage";
import { buildStartupDemoDates } from "./demoState";

export const PROFILE_KEY = "profile.data";
export const PENDING_KEY = "profile.pending";
export const SAVED_AT_KEY = "profile.savedAt";

const MB = 1024 * 1024;

/** The demo startup's profile (same values as registration step 7). */
export const DEMO_PROFILE: StartupProfile = {
  name: "BuildMatrix AI",
  foundedYear: "2023",
  hqCity: "Pune",
  hqState: "Maharashtra",
  website: "https://buildmatrix.example.com",
  linkedin: "https://linkedin.com/company/buildmatrix-example",
  category: "bim-digital-twin",
  domains: ["generative-design", "ai-site-inspection", "modular-prefab"],
  stage: "mvp",
  funding: "angel-preseed",
  founders: [
    { name: "Priya Sharma", role: "Co-founder & CEO", email: "priya.sharma@example.com", linkedin: "https://linkedin.com/in/priya-sharma-example" },
    { name: "Vikram Malhotra", role: "Co-founder & CTO", email: "vikram@buildmatrix.example.com", linkedin: "https://linkedin.com/in/vikram-malhotra-example" },
  ],
  teamSize: "6-10",
  members: [
    { name: "Rohit Sen", role: "Head of BIM" },
    { name: "Pooja Nair", role: "Lead AI Engineer" },
  ],
  problem: "Site teams find design clashes and progress gaps days late, from manual walkthroughs and photos. On mid-size commercial projects this leads to rework, idle crews and schedule slips.",
  solution: "A phone and 360° camera app that compares site captures with the BIM model every day, flags differences automatically and sends the right task to the right engineer.",
  customer: "General contractors and developers running commercial projects. Users are site engineers and BIM coordinators; buyers are project heads.",
  model: "Annual subscription per active site, with a lower-priced 3-month pilot plan.",
  traction: "2 paid pilots on commercial sites in Pune, 1 letter of intent from a regional developer, 40 weekly active site users.",
  valuation: "150000000",
  competitors: ["Manual site audits", "Generic photo documentation apps"],
  documents: {
    pitch: { name: "buildmatrix-pitch-deck.pdf", size: 4.2 * MB },
    coi: { name: "buildmatrix-incorporation-certificate.pdf", size: 1.8 * MB },
    pan: { name: "buildmatrix-company-pan.pdf", size: 0.6 * MB },
  },
};

/** One demo pending change (category), so the amber banner design is visible. */
export function demoDefaultPending(now: number): PendingChange[] {
  return [
    { key: "category", field: "Category", from: CATEGORIES[DEMO_PROFILE.category], to: CATEGORIES["robotics-automation"], value: "robotics-automation", at: now - DAY },
  ];
}

/** The data the profile pages load. */
export function buildDemoProfile(now: number): ProfileData {
  return {
    preparedAt: now,
    refId: buildStartupDemoDates(now, null).refId,
    profile: DEMO_PROFILE,
    pending: [],
  };
}

// ---- Current saved state of this browser ----
const currentProfile = (): StartupProfile => readStored<StartupProfile | null>(PROFILE_KEY, null) ?? DEMO_PROFILE;
const currentPending = (): PendingChange[] => readStored<PendingChange[] | null>(PENDING_KEY, null) ?? demoDefaultPending(Date.now());

/** Removes one pending request (the startup cancelled it). */
export function demoCancelPending(key: string): void {
  writeStored(PENDING_KEY, currentPending().filter((change) => change.key !== key));
}

/**
 * Saves an edit. Key fields (name, category, stage, company documents) become pending
 * requests and keep their current value. Everything else is published straight away.
 */
export function demoSaveEdits(edits: ProfileEdits): SaveResult {
  const profile = { ...currentProfile() };
  let pending = currentPending();
  const next = edits.profile;
  const now = Date.now();
  let published = 0;
  let sent = 0;

  /** Creates (or replaces) a request for the same field. */
  const request = (key: string, field: string, from: string, to: string, value: unknown) => {
    pending = pending.filter((change) => change.key !== key);
    pending.push({ key, field, from, to, value, at: now });
    sent += 1;
  };

  // Key edits: requests only. The profile keeps its current value.
  if (next.name.trim() !== profile.name) request("name", "Startup name", profile.name, next.name.trim(), next.name.trim());
  if (next.category !== profile.category) request("category", "Category", CATEGORIES[profile.category] ?? "—", CATEGORIES[next.category], next.category);
  if (next.stage !== profile.stage) request("stage", "Stage", STAGES[profile.stage] ?? "—", STAGES[next.stage], next.stage);

  // Minor edits: written straight to the profile.
  const set = <K extends keyof StartupProfile>(prop: K, value: StartupProfile[K]) => {
    if (profile[prop] !== value) {
      profile[prop] = value;
      published += 1;
    }
  };
  set("hqCity", next.hqCity.trim());
  set("hqState", next.hqState);
  set("website", next.website.trim());
  set("linkedin", next.linkedin.trim());
  set("funding", next.funding);
  set("problem", next.problem.trim());
  set("solution", next.solution.trim());
  set("customer", next.customer.trim());
  set("model", next.model.trim());
  set("traction", next.traction.trim());
  set("teamSize", next.teamSize);

  profile.founders = profile.founders.map((founder, index) => {
    const edited = next.founders[index];
    if (!edited) return founder;
    const name = edited.name.trim();
    const role = edited.role.trim();
    let copy = founder;
    if (name && name !== founder.name) { copy = { ...copy, name }; published += 1; }
    if (role && role !== founder.role) { copy = { ...copy, role }; published += 1; }
    return copy;
  });

  const members = next.members.map((m) => ({ name: m.name.trim(), role: m.role.trim() })).filter((m) => m.name);
  if (JSON.stringify(members) !== JSON.stringify(profile.members)) {
    profile.members = members;
    published += 1;
  }

  // Documents: the pitch deck publishes; company documents become requests.
  const documents = { ...profile.documents };
  for (const rule of DOC_RULES) {
    const picked = edits.newDocs[rule.id];
    if (!picked) continue;
    if (rule.key) request(`doc:${rule.id}`, rule.label, documents[rule.id]?.name ?? "Not uploaded", picked.name, picked);
    else { documents[rule.id] = picked; published += 1; }
  }
  profile.documents = documents;

  writeStored(PROFILE_KEY, profile);
  writeStored(PENDING_KEY, pending);
  writeStored(SAVED_AT_KEY, now);
  return { published, sent };
}

/** Plays AmpliNxt approving every pending change: the requested values become current. */
export function demoApprovePending(): void {
  const profile = { ...currentProfile(), documents: { ...currentProfile().documents } };
  for (const change of currentPending()) {
    if (change.key === "name") profile.name = String(change.value);
    else if (change.key === "category") profile.category = change.value as StartupProfile["category"];
    else if (change.key === "stage") profile.stage = change.value as StartupProfile["stage"];
    else if (change.key.startsWith("doc:")) profile.documents[change.key.slice(4) as keyof StartupProfile["documents"]] = change.value as StoredDoc;
  }
  writeStored(PROFILE_KEY, profile);
  writeStored(PENDING_KEY, []);
}

/** Plays AmpliNxt rejecting every pending change: nothing changes. */
export function demoRejectPending(): void {
  writeStored(PENDING_KEY, []);
}

