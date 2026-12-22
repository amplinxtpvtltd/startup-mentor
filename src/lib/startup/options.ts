/**
 * Option lists a startup picks from in registration and in the profile
 * (Startup PRD S-07 steps 1 to 3, S-17). Keys are what is stored; the values are
 * what people read. Production: these lists are managed by AmpliNxt admins and
 * come from the server; this file is the fallback / the shape.
 */

/** Indian states and union territories. */
export const STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat", "Haryana", "Himachal Pradesh",
  "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha",
  "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Andaman and Nicobar Islands", "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir", "Ladakh",
  "Lakshadweep", "Puducherry",
] as const;

export const CATEGORIES = {
  "bim-digital-twin": "BIM & Digital Twin",
  "robotics-automation": "Construction Robotics & Automation",
  "materials-sustainability": "Green Materials & Sustainability",
  "supply-chain-prefab": "Supply Chain & Modular Prefab",
  "project-management": "Project Management Software",
  "safety-field": "Jobsite Safety & Field Tech",
} as const;
export type CategoryKey = keyof typeof CATEGORIES;

export const DOMAINS = {
  "laser-scanning": "3D Laser Scanning",
  "generative-design": "Generative Design",
  "ai-site-inspection": "AI Site Inspection",
  "carbon-accounting": "Carbon Accounting",
  "autonomous-machinery": "Autonomous Machinery",
  "modular-prefab": "Modular Prefabrication",
  "iot-sensors": "IoT Sensors",
  "safety-telematics": "Safety Telematics",
} as const;
export type DomainKey = keyof typeof DOMAINS;

export const STAGES = {
  idea: "Idea",
  prototype: "Prototype",
  mvp: "MVP",
  "early-revenue": "Early revenue",
  growth: "Growth",
} as const;
export type StageKey = keyof typeof STAGES;

/** The five stages as picture cards on the registration step 3. */
export const STAGE_DETAILS: ReadonlyArray<{ id: StageKey; label: string; desc: string; icon: string }> = [
  { id: "idea", label: "Idea", desc: "Validating the concept and market", icon: "lightbulb" },
  { id: "prototype", label: "Prototype", desc: "Working proof of concept", icon: "science" },
  { id: "mvp", label: "MVP", desc: "Usable product in trial pilots", icon: "rocket_launch" },
  { id: "early-revenue", label: "Early revenue", desc: "First paying customers", icon: "payments" },
  { id: "growth", label: "Growth", desc: "Scaling a proven business", icon: "trending_up" },
];

export const FUNDING = {
  bootstrapped: "Bootstrapped / unfunded",
  "angel-preseed": "Angel & pre-seed",
  "seed-pre-a": "Seed & pre-Series A",
  "series-a": "Series A",
  "series-b-plus": "Series B and later",
  listed: "Listed",
  other: "Other (grants, debt, deals)",
} as const;
export type FundingKey = keyof typeof FUNDING;

export const TEAM_SIZES = {
  "1-5": "1–5 people",
  "6-10": "6–10 people",
  "11-25": "11–25 people",
  "26-50": "26–50 people",
  "50+": "50+ people",
} as const;
export type TeamSizeKey = keyof typeof TEAM_SIZES;
