/**
 * PROTOTYPE ONLY – remove before release
 *
 * Fake data for every logged-in Mentor page (dashboard, requests, sessions,
 * find startups, association, notifications), ported from
 * code/mentor/demo-data.js. All names are fictional. Dates are relative to
 * "now", so screens never look out of date. Times are IST.
 *
 * `buildMentorDemo()` is a plain function with no browser code, so a Server
 * Component can call it. Anything the demo user saved in the browser
 * (session notes, offers sent, profile capacity) is NOT here: merge it in a
 * client component with the helpers in `./mentorStore.ts`.
 *
 * Production: delete this file; every value comes from the server API.
 */
import { DAY, HOUR, MINUTE, istAt } from "@/lib/datetime";
import type {
  MentorData,
  Assignment,
  Association,
  DirectoryStartup,
  Interest,
  MentorSession,
  MentorStartup,
  StartupProfile,
} from "@/lib/mentor/types";
import type { PortalNotification } from "@/lib/portal/types";
import { mentorRoutes } from "@/lib/portal/routes";

/** Demo switches (the prototype used `?demo=` in the address). */
export type MentorDemoFlag = "no-link" | "term-ending" | "empty" | undefined;

export type MentorDemo = MentorData;

export function buildMentorDemo(now: number = Date.now(), flag?: MentorDemoFlag): MentorDemo {
  // Next session starts 10 minutes from now (rounded to 5 min) so "Join" is live on the dashboard.
  const soon = Math.ceil((now + 10 * MINUTE) / (5 * MINUTE)) * 5 * MINUTE;

  // ---- Startups (fictional) ----
  const startups: MentorStartup[] = [
    { id: "buildtech-robotics", name: "BuildTech Robotics", initials: "BR", category: "Construction robotics", stage: "MVP", city: "Pune" },
    { id: "sitesense-iot", name: "SiteSense IoT", initials: "SS", category: "IoT sensors", stage: "Early revenue", city: "Bengaluru" },
    { id: "bimflow-labs", name: "BIMFlow Labs", initials: "BF", category: "Generative design", stage: "Prototype", city: "Ahmedabad" },
    { id: "greenslab-materials", name: "GreenSlab Materials", initials: "GS", category: "Green materials", stage: "Prototype", city: "Chennai" },
    { id: "pourplan-systems", name: "PourPlan Systems", initials: "PP", category: "Site scheduling", stage: "Idea", city: "Hyderabad" },
  ];

  // ---- One-page profiles (M-18). Founders: name and role only, never contact details. ----
  const profiles: Record<string, StartupProfile> = {
    "buildtech-robotics": {
      tagline: "Rebar-tying robots for mid-size building sites.",
      problem: "Tying rebar by hand is slow, tiring work, and builders find it hard to hire enough skilled crew for it.",
      solution: "A track-guided robot that ties rebar crossings on slabs. One operator supervises it while the crew works on other tasks.",
      customers: "Mid-size builders and precast yards working on repeat floor plates.",
      traction: "Tested on two of our own sites. Two builders have agreed to talk about a paid pilot.",
      founders: [{ name: "Rohan Kulkarni", role: "CEO & co-founder" }, { name: "Meera Joshi", role: "CTO & co-founder" }],
      deck: { file: "buildtech-robotics-deck.pdf", pages: 14, updatedAt: now - 3 * DAY },
    },
    "sitesense-iot": {
      tagline: "Low-cost sensors that track concrete curing and site conditions.",
      problem: "Site teams guess when concrete is ready, which leads to early formwork removal or wasted days.",
      solution: "Wireless sensors in the pour send strength and temperature readings to a simple phone dashboard.",
      customers: "Builders and ready-mix suppliers running several sites at once.",
      traction: "Running on three free pilot sites. One builder has asked for a price for five more sites.",
      founders: [{ name: "Kavya Rao", role: "CEO & co-founder" }, { name: "Arjun Menon", role: "Head of hardware" }],
      deck: { file: "sitesense-iot-deck.pdf", pages: 12, updatedAt: now - 20 * DAY },
    },
    "bimflow-labs": {
      tagline: "Floor layouts generated from a site plan in minutes.",
      problem: "Early layout options take designers days, so builders compare only one or two before deciding.",
      solution: "Upload a site plan and rules; the tool suggests several layouts with area and cost estimates.",
      customers: "Residential builders and small design firms.",
      traction: "Working prototype. Five design firms are testing it for free.",
      founders: [{ name: "Nikhil Shah", role: "CEO & founder" }],
      deck: { file: "bimflow-labs-deck.pdf", pages: 10, updatedAt: now - 41 * DAY },
    },
    "greenslab-materials": {
      tagline: "Lower-carbon floor slabs for mid-size builders.",
      problem: "Builders want lower-carbon materials but cannot pay much more than for standard slabs.",
      solution: "A slab mix that uses less cement and comes with a carbon report for each pour.",
      customers: "Mid-size builders with green-building targets.",
      traction: "Lab tests done. Two builders agreed to pilot it on one floor each.",
      founders: [{ name: "Divya Iyer", role: "CEO & co-founder" }, { name: "Sameer Pillai", role: "COO & co-founder" }],
      deck: { file: "greenslab-materials-deck.pdf", pages: 16, updatedAt: now - 150 * DAY },
    },
    "pourplan-systems": {
      tagline: "Pour schedules that site teams and ready-mix suppliers share.",
      problem: "Concrete pours get delayed because the site and the supplier work from different schedules.",
      solution: "One shared pour calendar with reminders and same-day changes for both sides.",
      customers: "Builders running several pours a week and their ready-mix suppliers.",
      traction: "Early idea. Interviews done with six site engineers.",
      founders: [{ name: "Farhan Siddiqui", role: "CEO & founder" }],
      deck: { file: "pourplan-systems-deck.pdf", pages: 9, updatedAt: now - 100 * DAY },
    },
  };

  // ---- Assignments (M-17 / M-18). AmpliNxt assigns; the mentor cannot change them. ----
  const assignments: Assignment[] = [
    {
      id: "a-101", startupId: "buildtech-robotics", status: "new", assignedAt: now - 1 * DAY,
      goal: "Plan a 3-month pilot of our rebar-tying robot with a mid-size builder.",
      detail: "We have a working robot tested on two of our own sites. We need help choosing a builder, scoping the pilot and agreeing on success measures.",
      focus: ["Go-to-market", "Pilot projects"],
    },
    {
      id: "a-087", startupId: "sitesense-iot", status: "active", assignedAt: now - 34 * DAY,
      goal: "Set sensor pricing for builders and win the first two paid sites.",
      detail: "Our sensors run on three free pilot sites. We want a pricing model builders accept and a plan to convert one pilot to paid.",
      focus: ["Pricing", "Sales"],
    },
    {
      id: "a-079", startupId: "bimflow-labs", status: "active", assignedAt: now - 48 * DAY,
      goal: "Find three builders willing to trial our layout tool.",
      detail: "Our tool generates floor layouts from a site plan. We need introductions to the right teams at builders and a short trial plan.",
      focus: ["Go-to-market", "Operations"],
    },
    {
      id: "a-052", startupId: "greenslab-materials", status: "ended", closure: "completed", assignedAt: now - 140 * DAY, endedAt: now - 20 * DAY,
      goal: "Price our low-carbon slab for mid-size builders.",
      detail: "We compared premium unit pricing with a cost-neutral bundle and picked a launch price for two pilot builders.",
      focus: ["Pricing"],
    },
    {
      id: "a-064", startupId: "pourplan-systems", status: "ended", closure: "early", assignedAt: now - 95 * DAY, endedAt: now - 40 * DAY,
      closeReason: "The founder paused the startup to finish a site job.",
      goal: "Test whether builders would pay for a shared pour calendar.",
      detail: "We wanted help planning customer interviews and a simple paid trial.",
      focus: ["Customer discovery"],
    },
  ];

  // ---- Sessions (M-19 / M-20). Meeting links point to example.com (fake). ----
  const sessions: MentorSession[] = [
    { id: "s-214", startupId: "buildtech-robotics", topic: "Pilot proposal review", start: soon, minutes: 45, link: "https://meet.example.com/aeco-s-214" },
    { id: "s-215", startupId: "sitesense-iot", topic: "Sensor pricing", start: istAt(2, 17, 30, now), minutes: 45, link: "https://meet.example.com/aeco-s-215" },
    { id: "s-216", startupId: "bimflow-labs", topic: "Builder outreach", start: istAt(5, 18, 0, now), minutes: 30, link: "https://meet.example.com/aeco-s-216" },
    // Past session without notes yet: the next action is "Add notes". demoDraft pre-fills the editor in demos.
    {
      id: "s-209", startupId: "sitesense-iot", topic: "Pilot site shortlist", start: istAt(-1, 17, 0, now), minutes: 45,
      link: "https://meet.example.com/aeco-s-209", notes: false,
      demoDraft: {
        html: "<p>Went through the five sites the builder offered for paid pilots.</p><ul><li><strong>Shortlist:</strong> pick the two sites with pours in the next month.</li><li><strong>Pricing:</strong> use the per-site price from our last session.</li><li><strong>Success:</strong> same three measures as the free pilots.</li></ul>",
      },
    },
    // Cancelled by AmpliNxt: the reason is shown to the mentor.
    {
      id: "s-212", startupId: "bimflow-labs", topic: "Trial plan for builders", start: istAt(-3, 18, 0, now), minutes: 30, link: null,
      cancelled: { at: istAt(-4, 11, 0, now), reason: "BIMFlow Labs asked to move this session. AmpliNxt will set a new time." },
    },
    {
      id: "s-205", startupId: "bimflow-labs", topic: "Product demo feedback", start: istAt(-8, 18, 0, now), minutes: 30,
      link: "https://meet.example.com/aeco-s-205", notes: true, notesSavedAt: istAt(-8, 19, 0, now),
      notesHtml: "<ul><li><strong>Demo:</strong> start with the site plan upload, not the settings screen.</li><li><strong>Outreach:</strong> build a list of builders who repeat the same floor plates.</li><li><strong>Next session:</strong> review the list and a short trial plan.</li></ul>",
    },
    {
      id: "s-201", startupId: "sitesense-iot", topic: "Pilot goals and success measures", start: istAt(-15, 17, 30, now), minutes: 45,
      link: "https://meet.example.com/aeco-s-201", notes: true, notesSavedAt: istAt(-15, 18, 40, now),
      notesHtml: "<p>Agreed three success measures for the free pilots:</p><ol><li>Days saved per pour</li><li>Sensor uptime</li><li>Site team using the dashboard every day</li></ol><p><strong>Pricing:</strong> draft a per-site price before the next session.</p>",
      // The startup's own rating is never in the mentor's data: ratings are seen by AmpliNxt only (decided 8 Dec 2026).
      mentorFeedback: { rating: 4, comment: "Well prepared with pilot data. Needs to follow up faster on pricing.", at: istAt(-15, 19, 0, now) },
    },
    {
      id: "s-190", startupId: "greenslab-materials", topic: "Final pricing review", start: istAt(-24, 17, 0, now), minutes: 45,
      link: "https://meet.example.com/aeco-s-190", notes: true, notesSavedAt: istAt(-24, 18, 15, now),
      notesHtml: "<p>Launch price agreed for the two pilot builders. <em>Mentoring closes after this session.</em></p>",
    },
    {
      id: "s-180", startupId: "greenslab-materials", topic: "Pricing options", start: istAt(-45, 17, 0, now), minutes: 45,
      link: "https://meet.example.com/aeco-s-180", notes: true, notesSavedAt: istAt(-45, 18, 10, now),
      notesHtml: "<p>Compared premium unit pricing with a cost-neutral bundle.</p><ul><li>Price both options for one floor.</li><li>Ask the two pilot builders which they prefer.</li></ul>",
    },
    {
      id: "s-170", startupId: "pourplan-systems", topic: "Interview plan", start: istAt(-80, 18, 0, now), minutes: 30,
      link: "https://meet.example.com/aeco-s-170", notes: true, notesSavedAt: istAt(-80, 18, 45, now),
      notesHtml: "<p>Planned interviews with site engineers and ready-mix dispatchers.</p>",
    },
    {
      id: "s-165", startupId: "pourplan-systems", topic: "Interview findings", start: istAt(-60, 18, 0, now), minutes: 30,
      link: "https://meet.example.com/aeco-s-165", notes: true, notesSavedAt: istAt(-60, 18, 40, now),
      notesHtml: "<p>Six interviews done. Delays are real, but site teams already use group chats for pour changes.</p>",
    },
  ];
  // Demo switch: AmpliNxt has not added the meeting link to the SiteSense session yet (M-19 error state).
  if (flag === "no-link") {
    const target = sessions.find((s) => s.id === "s-215");
    if (target) target.link = null;
  }

  // ---- Association with AmpliNxt (M-25). "term-ending" shows the amber "30 days or less left" card. ----
  const termEnding = flag === "term-ending";
  const association: Association = {
    approvedAt: now - 61 * DAY,
    termStart: istAt(-61, 0, 0, now),
    termEnd: istAt(termEnding ? 21 : 124, 0, 0, now),
  };

  // ---- Notifications (bell + M-27). `category` is the filter chip: requests · sessions · startups · association. ----
  const notifications: PortalNotification[] = [
    { id: "n-remind-214", category: "sessions", icon: "alarm", tone: "text-status-warning bg-warning-container", title: "Session in 1 hour", body: "BuildTech Robotics · Pilot proposal review. Join from your dashboard.", at: soon - 60 * MINUTE, href: mentorRoutes.dashboard },
    { id: "n-session-214", category: "sessions", icon: "event_available", tone: "text-secondary bg-surface-container-low", title: "Session scheduled", body: "AmpliNxt scheduled BuildTech Robotics · Pilot proposal review.", at: now - 20 * HOUR, href: mentorRoutes.sessions },
    { id: "n-assign-101", category: "requests", icon: "assignment_ind", tone: "text-primary-container bg-surface-container-low", title: "New startup assigned", body: "AmpliNxt assigned BuildTech Robotics to you.", at: now - 1 * DAY + 2 * HOUR, href: mentorRoutes.request("a-101") },
    { id: "n-cancel-212", category: "sessions", icon: "event_busy", tone: "text-status-error bg-error-container", title: "Session cancelled", body: 'BIMFlow Labs asked to move "Trial plan for builders". AmpliNxt will set a new time.', at: istAt(-4, 11, 0, now), href: `${mentorRoutes.sessions}?tab=past`, read: true },
    { id: "n-done-052", category: "startups", icon: "verified", tone: "text-primary-container bg-surface-container-low", title: "Mentoring completed", body: "AmpliNxt closed mentoring for GreenSlab Materials.", at: now - 20 * DAY, href: `${mentorRoutes.requests}?tab=ended`, read: true },
    { id: "n-early-064", category: "startups", icon: "do_not_disturb_on", tone: "text-on-surface-variant bg-surface-container-low", title: "Mentoring closed early", body: "PourPlan Systems: the founder paused the startup to finish a site job.", at: now - 40 * DAY, href: `${mentorRoutes.requests}?tab=ended`, read: true },
    { id: "n-welcome", category: "association", icon: "celebration", tone: "text-status-success bg-success-container", title: "You're now an AmpliNxt mentor", body: "AmpliNxt approved your association. Your profile is visible to startups.", at: now - 61 * DAY, href: mentorRoutes.profile, read: true },
  ];
  // "term-ending" also adds the "association ending" notice (PRD §7.3: 30 days before the end).
  if (termEnding) {
    notifications.unshift({ id: "n-assoc-ending", category: "association", icon: "event_upcoming", tone: "text-status-warning bg-warning-container", title: "Association ends in 21 days", body: "Your term with AmpliNxt ends soon. Check your association to renew or end it.", at: now - 2 * HOUR, href: `${mentorRoutes.profile}?tab=association` });
  }

  // ---- Find startups directory (M-28 / M-29). Summary fields only: no founders, contacts or funding. ----
  const directoryBase: Array<Omit<DirectoryStartup, "problem" | "solution" | "customers">> = [
    { id: "terraframe-modular", name: "TerraFrame Modular", initials: "TF", category: "Modular housing", city: "Pune", stage: "Prototype", summary: "Factory-built wall panels for affordable housing.", help: ["Go-to-market", "Pilot projects"], match: true, addedAt: now - 2 * DAY },
    { id: "rebarvision", name: "RebarVision", initials: "RV", category: "Construction robotics", city: "Pune", stage: "Prototype", summary: "Camera checks of rebar spacing before a pour.", help: ["Pilot projects", "Fundraising"], match: true, addedAt: now - 4 * DAY },
    { id: "ductsense-analytics", name: "DuctSense Analytics", initials: "DA", category: "IoT sensors", city: "Bengaluru", stage: "MVP", summary: "Sensors that find HVAC duct leaks during commissioning.", help: ["Pricing", "Go-to-market"], match: false, addedAt: now - 6 * DAY },
    { id: "crewledger", name: "CrewLedger", initials: "CL", category: "Site scheduling", city: "Hyderabad", stage: "MVP", summary: "Daily attendance and wage records for site crews.", help: ["Pricing", "Pilot projects"], match: false, addedAt: now - 9 * DAY },
    { id: "kilnzero-bricks", name: "KilnZero Bricks", initials: "KZ", category: "Green materials", city: "Chennai", stage: "Idea", summary: "Low-carbon bricks fired without coal.", help: ["Fundraising", "Operations"], match: false, addedAt: now - 12 * DAY },
    { id: "aquacure-systems", name: "AquaCure Systems", initials: "AC", category: "Green materials", city: "Ahmedabad", stage: "Idea", summary: "Water recycling for curing on large sites.", help: ["Operations", "Pilot projects"], match: false, addedAt: now - 15 * DAY },
    // SiteSense IoT and BIMFlow Labs are already assigned to this mentor, so their cards say "Assigned to you".
    { id: "sitesense-iot", name: "SiteSense IoT", initials: "SS", category: "IoT sensors", city: "Bengaluru", stage: "Early revenue", summary: "Concrete curing sensors for faster formwork cycles.", help: ["Pricing", "Go-to-market"], match: true, addedAt: now - 40 * DAY },
    { id: "bimflow-labs", name: "BIMFlow Labs", initials: "BF", category: "Generative design", city: "Ahmedabad", stage: "Prototype", summary: "Floor layouts generated from a site plan.", help: ["Go-to-market", "Operations"], match: true, addedAt: now - 55 * DAY },
  ];
  // Text each startup shares with all active mentors (M-29): problem, solution, customers.
  // Pitch deck, traction and founders are shared only after AmpliNxt assigns the startup.
  const directoryText: Record<string, [string, string, string]> = {
    "terraframe-modular": ["Affordable housing projects lose weeks to slow brick-and-plaster walls, and site labour is hard to find.", "Light concrete wall panels made in a factory and fixed on site in days, with wiring channels already in place.", "Mid-size builders of affordable housing in Pune and Mumbai."],
    rebarvision: ["Rebar spacing errors are often found only after concrete is poured, when fixing them is costly.", "A phone camera app that checks rebar spacing and cover against the drawing before the pour.", "Site engineers and quality teams at mid-size builders."],
    "ductsense-analytics": ["Leaky HVAC ducts waste energy, and leaks are hard to find once ceilings are closed.", "Clip-on sensors that measure air flow during commissioning and point to the leaking run.", "HVAC contractors and commissioning agents for offices and hospitals."],
    crewledger: ["Site crew attendance and wages are kept on paper, which leads to disputes and late payments.", "A simple app where supervisors mark daily attendance and wages are worked out automatically.", "Labour contractors and small builders."],
    "kilnzero-bricks": ["Coal-fired brick kilns cause heavy pollution and carbon emissions.", "Bricks cured without firing, using fly ash and a low-energy curing chamber.", "Builders and government housing projects that need low-carbon materials."],
    "aquacure-systems": ["Large sites use a lot of fresh water to cure concrete, and much of it runs off.", "A compact unit that collects, filters and reuses curing water on site.", "Large infrastructure and township builders in water-short regions."],
    "sitesense-iot": ["Builders strip formwork on fixed days, not when concrete is actually ready, which slows each floor.", "Wireless sensors in fresh concrete report strength gain, so formwork can be moved as soon as it is safe.", "Builders of mid-rise and high-rise residential projects."],
    "bimflow-labs": ["Early floor layouts take architects days of manual work for each site option.", "Software that generates floor layout options from a site plan and local building rules.", "Builders and small architecture firms planning residential projects."],
  };
  const directory: DirectoryStartup[] = directoryBase.map((s) => {
    const text = directoryText[s.id] ?? ["", "", ""];
    return { ...s, problem: text[0], solution: text[1], customers: text[2] };
  });

  // ---- Offers to mentor this mentor sent (My interest tab) ----
  const interests: Interest[] = [
    { startupId: "kilnzero-bricks", status: "sent", at: now - 3 * DAY, focus: ["Fundraising", "Operations"], note: "I helped a fly-ash brick maker set up its first plant and can help plan operations and a first funding round." },
    { startupId: "aquacure-systems", status: "declined", at: now - 10 * DAY, reviewedAt: now - 6 * DAY, reason: "AmpliNxt matched a mentor with water treatment experience." },
  ];

  // "empty" = a brand-new mentor with nothing yet, to show the empty states on every page.
  // The directory itself stays: a new mentor can still browse it.
  if (flag === "empty") {
    assignments.length = 0;
    sessions.length = 0;
    notifications.length = 0;
    interests.length = 0;
  }

  return { now, startups, profiles, assignments, sessions, association, notifications, directory, interests };
}

/** Finds a startup by id. */
export function findStartup(demo: MentorDemo, id: string): MentorStartup | undefined {
  return demo.startups.find((s) => s.id === id);
}
