/**
 * Words for the keys a startup chose at registration (category and stage).
 * The database stores the key ("safety-field"); people read the label. Keep in step with
 * `mentor_startup/src/lib/startup/options.ts`. Plain data: safe for server and browser files.
 */
const CATEGORY: Record<string, string> = {
  "bim-digital-twin": "BIM & Digital Twin",
  "robotics-automation": "Construction Robotics & Automation",
  "materials-sustainability": "Green Materials & Sustainability",
  "supply-chain-prefab": "Supply Chain & Modular Prefab",
  "project-management": "Project Management Software",
  "safety-field": "Jobsite Safety & Field Tech",
};

const STAGE: Record<string, string> = {
  idea: "Idea",
  prototype: "Prototype",
  mvp: "MVP",
  "early-revenue": "Early revenue",
  growth: "Growth",
};

/** Label of a category or stage; an unknown key is shown as it is, an empty one as "". */
export const categoryLabel = (key: string | null | undefined): string => (key ? (CATEGORY[key] ?? key) : "");
export const stageLabel = (key: string | null | undefined): string => (key ? (STAGE[key] ?? key) : "");
