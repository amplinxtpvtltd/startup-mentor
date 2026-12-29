/**
 * Loads the Onboarding page (Startup PRD S-11) on the server, and works out the progress from
 * the document rows (the Dashboard card uses the same rule, so both always agree).
 */
import { createClient } from "@/lib/supabase/server";
import { toMs } from "@/lib/supabase/values";
import type { OnboardingData, OnboardingDocKey, OnboardingProgress } from "./onboarding";

export async function getOnboarding(): Promise<OnboardingData> {
  const supabase = await createClient();
  const [startup, documents] = await Promise.all([
    supabase.from("startups").select("ref_id, access_state, onboarding_celebrated_at").single(),
    supabase.from("onboarding_documents").select("kind, file_name, size_bytes, status, reject_reason, submitted_at"),
  ]);
  if (startup.error) throw startup.error;
  if (documents.error) throw documents.error;

  // The confetti plays once: show it now and record that it was shown.
  const celebrate = startup.data.access_state === "ONBOARDED" && !startup.data.onboarding_celebrated_at;
  if (celebrate) {
    const { error } = await supabase.rpc("mark_onboarding_celebrated");
    if (error) console.error("[onboarding] mark celebrated failed:", error.message); // not worth failing the page
  }

  return {
    preparedAt: Date.now(),
    refId: startup.data.ref_id ?? "",
    progress: { ...toOnboardingProgress(documents.data ?? []), celebrate },
  };
}

/** One `onboarding_documents` row, as the queries read it. */
interface OnboardingDocRow {
  kind: string;
  file_name: string | null;
  size_bytes: number | null;
  status: string;
  reject_reason: string | null;
  submitted_at: string | null;
}

/**
 * Works out the onboarding card's status from the document rows:
 *  - any document rejected            -> "rejected" (with AmpliNxt's reason)
 *  - both documents verified           -> "verified"
 *  - submitted and waiting for a check -> "pending"
 *  - otherwise                         -> "in-progress"
 * The confetti flag is not sent here: it belongs to the Onboarding page.
 */
export function toOnboardingProgress(rows: OnboardingDocRow[]): OnboardingProgress {
  const keys: OnboardingDocKey[] = ["agreement", "terms"];
  const byKind = new Map(rows.map((r) => [r.kind, r]));
  const uploads: OnboardingProgress["uploads"] = {};
  for (const key of keys) {
    const row = byKind.get(key);
    uploads[key] = row?.file_name && row.size_bytes ? { name: row.file_name, size: row.size_bytes } : null;
  }

  const rejected = rows.find((r) => r.status === "rejected");
  const submittedAt = Math.max(0, ...rows.map((r) => toMs(r.submitted_at)));
  const common = { uploads, submittedAt: submittedAt || undefined };

  if (rejected) return { ...common, status: "rejected", rejectReason: rejected.reject_reason ?? undefined };
  if (keys.every((k) => byKind.get(k)?.status === "verified")) return { ...common, status: "verified" };
  if (rows.some((r) => r.status === "pending")) return { ...common, status: "pending" };
  return { ...common, status: "in-progress" };
}
