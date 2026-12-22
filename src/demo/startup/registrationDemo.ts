/**
 * PROTOTYPE ONLY – remove before release
 *
 * Fake registration-wizard data and draft storage, ported from code/startup/registration-step-*.html.
 * The demo keeps each step's draft in browser storage ("aeco.registration.step1" ... "step6").
 * Production saves drafts on the server.
 */
import type { RegistrationDrafts, Step1Draft, Step2Draft, Step3Draft, Step4Draft, Step5Draft, Step6Draft, VerifiedAccount } from "@/lib/startup/registration";
import type { StartupProfile } from "@/lib/startup/profile";
import { writeStored } from "@/lib/storage";
import { SUBMITTED_AT_KEY } from "./demoState";
import { PROFILE_KEY } from "./profileDemo";

/** Browser-storage key of one step's draft. */
export const draftKey = (step: number) => `registration.step${step}`;

/** Saves one step's draft in this browser. */
export function demoSaveDraft(step: number, data: unknown): void {
  writeStored(draftKey(step), data);
}

/**
 * Plays the server accepting the application: stores the submit time (the dashboard and Application
 * screens read it) and the profile built from the typed answers (the Profile screens read it).
 */
export function demoSubmitRegistration(d: RegistrationDrafts): void {
  writeStored(SUBMITTED_AT_KEY, new Date().toISOString());
  const documents: StartupProfile["documents"] = {};
  for (const doc of ["pitch", "coi", "pan", "gst", "dpiit"] as const) {
    const file = d.step5[doc];
    if (file) documents[doc] = { name: file.name, size: file.size };
  }
  const profile: StartupProfile = {
    name: d.step1.startupName.trim(),
    foundedYear: d.step1.foundedYear,
    hqCity: d.step1.hqCity.trim(),
    hqState: d.step1.hqState,
    website: d.step1.website.trim(),
    linkedin: d.step1.linkedin.trim(),
    category: d.step3.category as StartupProfile["category"],
    domains: d.step3.domains as StartupProfile["domains"],
    stage: d.step3.stage as StartupProfile["stage"],
    funding: d.step3.funding as StartupProfile["funding"],
    founders: d.step2.founders.filter((f) => f.name.trim()).map((f) => ({ name: f.name.trim(), role: f.role.trim(), email: f.email.trim(), linkedin: f.linkedin.trim() })),
    teamSize: d.step2.teamSize as StartupProfile["teamSize"],
    members: d.step2.members.filter((m) => m.name.trim()),
    problem: d.step4.problem.trim(),
    solution: d.step4.solution.trim(),
    customer: d.step4.customer.trim(),
    model: d.step4.model.trim(),
    traction: d.step4.traction.trim(),
    valuation: d.step4.valuation,
    competitors: d.step4.competitors,
    documents,
  };
  writeStored(PROFILE_KEY, profile);
}

/** Prefilled step 1 (fictional startup). */
export const DEMO_STEP1: Step1Draft = {
  startupName: "BuildMatrix AI",
  foundedYear: "2023",
  hqCity: "Pune",
  hqState: "Maharashtra",
  website: "https://buildmatrix.example.com",
  linkedin: "https://linkedin.com/company/buildmatrix-example",
};

/** A small fake logo (a blue-green tile with "BM"), shown on step 1 so the screen looks real. */
export const DEMO_LOGO_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1F7BB6"/><stop offset="1" stop-color="#3DC2AB"/></linearGradient></defs><rect width="64" height="64" rx="14" fill="url(#g)"/><text x="32" y="41" font-family="Arial,sans-serif" font-size="24" font-weight="700" fill="#fff" text-anchor="middle">BM</text></svg>';

/** The signed-up account (founder 1): their email and mobile were verified at signup. */
export const DEMO_ACCOUNT: VerifiedAccount = { email: "priya.sharma@example.com", phone: "98765 43210" };

/** Prefilled step 2 (fictional people). */
export const DEMO_STEP2: Step2Draft = {
  founders: [
    { name: "Priya Sharma", role: "Co-founder & CEO", email: DEMO_ACCOUNT.email, phone: DEMO_ACCOUNT.phone, linkedin: "https://linkedin.com/in/priya-sharma-example" },
    { name: "Vikram Malhotra", role: "Co-founder & CTO", email: "vikram@buildmatrix.example.com", phone: "98765 43211", linkedin: "https://linkedin.com/in/vikram-malhotra-example" },
  ],
  teamSize: "6-10",
  members: [
    { name: "Rohit Sen", role: "Head of BIM" },
    { name: "Pooja Nair", role: "Lead AI Engineer" },
  ],
};

/** Prefilled step 3. */
export const DEMO_STEP3: Step3Draft = {
  category: "bim-digital-twin",
  domains: ["generative-design", "ai-site-inspection", "modular-prefab"],
  stage: "mvp",
  funding: "angel-preseed",
};

/** Prefilled step 4. */
export const DEMO_STEP4: Step4Draft = {
  problem: "Site teams find design clashes and progress gaps days late, from manual walkthroughs and photos. On mid-size commercial projects this leads to rework, idle crews and schedule slips.",
  solution: "A phone and 360° camera app that compares site captures with the BIM model every day, flags differences automatically and sends the right task to the right engineer.",
  customer: "General contractors and developers running commercial projects. Users are site engineers and BIM coordinators; buyers are project heads.",
  model: "Annual subscription per active site, with a lower-priced 3-month pilot plan.",
  traction: "2 paid pilots on commercial sites in Pune, 1 letter of intent from a regional developer, 40 weekly active site users.",
  valuation: "150000000",
  competitors: ["Manual site audits", "Generic photo documentation apps"],
};

const MB = 1024 * 1024;
/** Prefilled step 5 (names and sizes only: a browser cannot prefill real files). */
export const DEMO_STEP5: Step5Draft = {
  pitch: { name: "buildmatrix-pitch-deck.pdf", size: 4.2 * MB },
  coi: { name: "buildmatrix-incorporation-certificate.pdf", size: 1.8 * MB },
  pan: { name: "buildmatrix-company-pan.pdf", size: 0.6 * MB },
};

/** Prefilled step 6. */
export const DEMO_STEP6: Step6Draft = {
  contactPerson: "0",
  consentShare: true,
  consentInvestors: true,
  consentComms: true,
  consentNewsletter: false,
};
