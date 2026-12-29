"use client";

import { useState, type ReactNode } from "react";
import type { Role } from "@/lib/auth/role";
import { loginPath } from "@/lib/auth/routes";
import { createClient } from "@/lib/supabase/client";

/** Ends the login on this browser, then opens the login page. A full page load, so no earlier page stays in memory. */
export async function logOut(role: Role): Promise<void> {
  const { error } = await createClient().auth.signOut({ scope: "local" });
  if (error) throw error;
  window.location.assign(loginPath(role));
}

/** The "Log out" button of the menus. It stays on the page and says so when logging out did not work. */
export function LogoutButton({ role, className, menuItem = false, children }: { role: Role; className: string; menuItem?: boolean; children: ReactNode }) {
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  return (
    <button
      type="button"
      role={menuItem ? "menuitem" : undefined}
      disabled={state === "busy"}
      onClick={() => {
        setState("busy");
        logOut(role).catch(() => setState("failed"));
      }}
      className={className}
    >
      {children}
      {state === "failed" && <span role="alert">: try again</span>}
    </button>
  );
}
