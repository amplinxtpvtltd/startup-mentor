"use client";

/**
 * PROTOTYPE ONLY – remove before release
 *
 * Builds a fake signed-in session in the browser and hands it to the portal
 * layout, so the shell works before there is a backend.
 *
 * Production: the layout is a Server Component that reads the session from the
 * server (token + database) and renders `PortalSessionProvider` itself. Then
 * delete this file and the `@/demo` folder.
 *
 * How it reads the demo state: the Startup unlock switch and the Mentor demo
 * flag live in browser storage / the page address. `useSyncExternalStore` reads
 * them in a way that matches the server render first (no hydration mismatch)
 * and then updates to the real values, and again whenever the switch changes.
 */
import { usePathname } from "next/navigation";
import { useMemo, useSyncExternalStore, type ReactNode } from "react";
import type { Role } from "@/lib/auth/role";
import { mentorRoutes } from "@/lib/portal/routes";
import { STORAGE_EVENT } from "@/lib/storage";
import { PortalSessionProvider } from "@/lib/portal/session-context";
import { buildDemoSession } from "./portalDemo";
import type { MentorDemoFlag } from "./mentor/demoData";
import { DEMO_CHANGED_EVENT, readDemoLevel, readOnboardingVerified, type DemoLevel } from "./startup/demoState";

/** Tells React when the demo state may have changed (another tab saved it, or the switch was pressed). */
function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(DEMO_CHANGED_EVENT, onChange);
  window.addEventListener(STORAGE_EVENT, onChange); // a save in this tab (e.g. onboarding approved) can change the access state
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(DEMO_CHANGED_EVENT, onChange);
    window.removeEventListener(STORAGE_EVENT, onChange);
  };
}

/** One text value that holds the whole demo state, so React can compare it cheaply: "level|verified|flag". */
function getSnapshot(): string {
  const flag = new URLSearchParams(window.location.search).get("demo") ?? "";
  return `${readDemoLevel()}|${readOnboardingVerified() ? 1 : 0}|${flag}`;
}
/** What the server (and the first browser render) see: the locked state, no flag. */
const getServerSnapshot = () => "0|0|";

export function DemoPortalSession({ role, children }: { role: Role; children: ReactNode }) {
  const pathname = usePathname();
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const session = useMemo(() => {
    const [level, verified, flag] = snapshot.split("|");
    return buildDemoSession({
      role,
      level: Number(level) as DemoLevel,
      verified: verified === "1",
      mentorEnded: pathname.startsWith(mentorRoutes.associationEnded),
      flag: (flag || undefined) as MentorDemoFlag,
    });
  }, [role, snapshot, pathname]);

  // `key` restarts the provider when the access state changes, so the read flags start fresh.
  return (
    <PortalSessionProvider key={`${session.access}|${snapshot}`} session={session}>
      {children}
    </PortalSessionProvider>
  );
}
