"use client";

/**
 * Tab bar of Reports & Settings (prototype `reports-settings.html`): Reports · Team and roles ·
 * Audit log. The chosen tab lives in the address (`?tab=team`), so a refresh or a shared link
 * opens the same tab. Team and roles + Audit log are listed only for Super Admin (the server
 * page also refuses them for other roles and shows Reports instead).
 */
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Tabs } from "@/components/ui/Tabs";
import { adminRoutes } from "@/lib/routes";
import type { SettingsTab } from "./reportRules";

export const SETTINGS_PANEL_ID = "settings-panel";

export function SettingsTabs({ tab, showTeamAndAudit }: { tab: SettingsTab; showTeamAndAudit: boolean }) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  const items: { value: SettingsTab; label: string }[] = [{ value: "reports", label: "Reports" }];
  if (showTeamAndAudit) items.push({ value: "team", label: "Team and roles" }, { value: "audit", label: "Audit log" });

  return (
    <div className="mt-5">
      <Tabs
        label="Reports and settings sections"
        items={items}
        value={tab}
        panelId={SETTINGS_PANEL_ID}
        // Each tab opens with its default filters; the server page loads that tab's data.
        onChange={(next) => startTransition(() => router.replace(adminRoutes.reports(next), { scroll: false }))}
      />
    </div>
  );
}
