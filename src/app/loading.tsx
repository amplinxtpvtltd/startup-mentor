import { LogoLoader } from "@/components/brand/LogoLoader";

/**
 * First-open loading screen of the Startup and Mentor portals. Next.js shows it while the signed-in frame is still being
 * prepared on the server. Areas with their own loading.tsx show a page skeleton instead.
 */
export default function Loading() {
  return <LogoLoader />;
}
