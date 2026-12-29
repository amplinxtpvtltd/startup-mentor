/**
 * Loads the registration wizard's saved answers on the server (Startup PRD S-07, S-08). RLS: own rows only.
 *
 * Every page of the wizard starts here, so this is also the guard: not signed in → login; a mentor → their
 * portal; already submitted → dashboard.
 */
import { cache } from "react";
import { redirect } from "next/navigation";
import { isRole } from "@/lib/auth/role";
import { dashboardPath, loginPath } from "@/lib/auth/routes";
import { startupRoutes } from "@/lib/portal/routes";
import { createClient } from "@/lib/supabase/server";
import {
  EMPTY_FOUNDER, EMPTY_STEP1, EMPTY_STEP2, EMPTY_STEP3, EMPTY_STEP4, EMPTY_STEP6,
  type RegistrationDrafts, type Step5Draft, type SubmissionReceipt, type VerifiedAccount,
} from "./registration";

/** How long a link to a private file works (seconds). */
const LINK_SECONDS = 60 * 60;

/**
 * Fills a blank draft with the saved values. A value of another kind than expected is ignored,
 * so an old or damaged draft can never break the page.
 */
function fill<T extends object>(blank: T, saved: unknown): T {
  if (typeof saved !== "object" || saved === null) return blank;
  const from = saved as Record<string, unknown>;
  const entries = Object.entries(blank).map(([key, empty]) => {
    const value = from[key];
    return [key, typeof value === typeof empty && Array.isArray(value) === Array.isArray(empty) && value !== null ? value : empty];
  });
  return Object.fromEntries(entries) as T;
}
const rows = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

/** The signed-in founder and their startup row (null before the first save). */
const loadFounder = cache(async () => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(loginPath("startup"));
  const profile = await supabase.from("profiles").select("role, status, email, phone").eq("id", auth.user.id).maybeSingle();
  if (profile.error) throw profile.error;
  if (!profile.data || profile.data.status !== "active" || !isRole(profile.data.role)) redirect(loginPath("startup"));
  if (profile.data.role !== "startup") redirect(dashboardPath(profile.data.role));

  const startup = await supabase.from("startups").select("id, name, access_state, ref_id, submitted_at, registration_drafts").eq("owner_id", auth.user.id).maybeSingle();
  if (startup.error) throw startup.error;
  return { supabase, profile: profile.data, startup: startup.data };
});

/** Everything the wizard shows. `photoUrls` has a short-lived link for every saved logo and photo, by storage path. */
export const getRegistration = cache(async (): Promise<{ account: VerifiedAccount; drafts: RegistrationDrafts; photoUrls: Record<string, string> }> => {
  const { supabase, profile, startup } = await loadFounder();
  if (startup && startup.access_state !== "REGISTERING") redirect(startupRoutes.dashboard); // already submitted

  const saved = (startup?.registration_drafts ?? {}) as Record<string, unknown>;
  const step2 = fill(EMPTY_STEP2, saved.step2);
  const drafts: RegistrationDrafts = {
    step1: fill(EMPTY_STEP1, saved.step1),
    step2: {
      ...step2,
      founders: rows(step2.founders).map((f) => fill(EMPTY_FOUNDER, f)),
      members: rows(step2.members).map((m) => fill({ name: "", role: "" }, m)),
    },
    step3: fill(EMPTY_STEP3, saved.step3),
    step4: fill(EMPTY_STEP4, saved.step4),
    step5: {},
    step6: fill(EMPTY_STEP6, saved.step6),
  };

  // Links to private files. A missing file gives no link; the page still opens.
  const links = async (bucket: string, paths: string[]): Promise<Record<string, string>> => {
    if (paths.length === 0) return {};
    const { data, error } = await supabase.storage.from(bucket).createSignedUrls(paths, LINK_SECONDS);
    if (error) console.error(`[register] links ${bucket}:`, error.message);
    return Object.fromEntries((data ?? []).flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl]] : [])));
  };

  if (startup) {
    const documents = await supabase.from("startup_documents").select("doc_type, file_name, size_bytes, storage_path").eq("startup_id", startup.id).not("storage_path", "is", null);
    if (documents.error) throw documents.error;
    const urls = await links("startup-docs", documents.data.map((d) => d.storage_path as string));
    for (const d of documents.data) {
      drafts.step5[d.doc_type as keyof Step5Draft] = { name: d.file_name ?? "", size: d.size_bytes ?? 0, path: d.storage_path, url: urls[d.storage_path] };
    }
  }
  const photoUrls = await links("photos", [drafts.step1.logoPath, ...drafts.step2.founders.map((f) => f.photoPath)].filter(Boolean));

  // The screens show +91 as fixed, so only the last ten digits are passed on: "98765 43210".
  const digits = (profile.phone ?? "").replace(/\D/g, "").slice(-10);
  return { account: { email: profile.email, phone: digits.replace(/^(\d{5})(\d+)$/, "$1 $2") }, drafts, photoUrls };
});

/** The receipt of the submitted application (S-08). Not submitted yet → back to the wizard. */
export async function getSubmissionReceipt(): Promise<SubmissionReceipt> {
  const { profile, startup } = await loadFounder();
  if (!startup?.submitted_at || !startup.ref_id) redirect(startupRoutes.register);
  return { accountEmail: profile.email, startupName: startup.name ?? "", refId: startup.ref_id, submittedAt: Date.parse(startup.submitted_at) };
}
