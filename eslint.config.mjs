// ESLint (flat config): Next.js core-web-vitals rules plus TypeScript rules.
// `npm run lint` must pass in the GitLab pipeline before a merge (System Design §13, stage 2).
import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

const eslintConfig = [
  ...coreWebVitals,
  ...typescript,
  { ignores: [".next/**", "node_modules/**", "next-env.d.ts", "superadmin/**"] },
];

export default eslintConfig;
