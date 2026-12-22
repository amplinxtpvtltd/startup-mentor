"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { ROLES, ROLE_LABEL, type Role } from "@/lib/auth/role";
import { Segmented } from "./Segmented";

/**
 * The Startup / Mentor switch at the top of the login and signup cards
 * (Startup PRD decision #14, Mentor PRD decision #9).
 *
 * The chosen role lives in the page address (`?role=mentor`). Picking a chip
 * loads the same page for that role, so the server draws the right form and the
 * choice survives a refresh. `hrefs` holds the ready-made address for each role.
 *
 * Remember: the switch is only a hint for the screen. The server checks the
 * account's real role after the password is verified.
 */
export function RoleSwitch({ role, hrefs }: { role: Role; hrefs: Record<Role, string> }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <div className="mb-6">
      <Segmented
        legend="I am a"
        hideLegend
        value={role}
        disabled={pending}
        options={ROLES.map((value) => ({ value, label: ROLE_LABEL[value] }))}
        onChange={(next) => {
          if (next === role) return;
          // `replace` keeps the browser Back button from stepping through every switch click.
          startTransition(() => router.replace(hrefs[next], { scroll: false }));
        }}
      />
    </div>
  );
}
