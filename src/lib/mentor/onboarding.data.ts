/**
 * Loads the Mentor onboarding pages (Mentor PRD M-09 to M-14) on the server.
 * Every query runs as the signed-in mentor: Row Level Security returns only their own rows.
 */
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { COUNTRY_CODES } from "@/lib/validation";
import { getMentorAccount } from "./guard";
import { EMPTY_STEP1, type AgreementTemplates, type MentorStep7Draft, EMPTY_STEP4, type OnboardingAccount, type OnboardingAnswers } from "./onboarding";

/** "+919876543210" becomes "+91 98765 43210"; other countries "+971 501234567". */
export function formatPhone(phone: string | null): string {
  if (!phone) return "";
  // Longest code first, so "+971" is not read as "+97…".
  const code = COUNTRY_CODES.map((c) => c.value).sort((a, b) => b.length - a.length).find((c) => phone.startsWith(c));
  if (!code) return phone;
  const rest = phone.slice(code.length);
  return `${code} ${code === "+91" && rest.length === 10 ? `${rest.slice(0, 5)} ${rest.slice(5)}` : rest}`;
}

/** The account details shown in the wizard. */
export async function getOnboardingAccount(): Promise<OnboardingAccount> {
  const { userId, profile } = await getMentorAccount();
  const { data, error } = await (await createClient()).from("signup_details").select("organisation").eq("profile_id", userId).maybeSingle();
  if (error) throw error;
  return {
    fullName: profile.full_name,
    phone: formatPhone(profile.phone),
    phoneVerified: profile.phone !== null && profile.phone_verified_at !== null,
    email: profile.email,
    organisation: data?.organisation ?? "",
  };
}

// The drafts are free-form JSON the browser sent, so each value is read with its type checked.
type Json = Record<string, unknown>;
const part = (value: unknown): Json => (typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Json) : {});
const text = (value: unknown): string => (typeof value === "string" ? value : "");
const list = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : []);

/** The mentor's row with the drafts, and the signed copies. One load per request. */
const loadRow = cache(async () => {
  const { userId } = await getMentorAccount();
  const supabase = await createClient();
  const [mentor, documents] = await Promise.all([
    supabase.from("mentors").select("onboarding_drafts, photo_path").eq("profile_id", userId).maybeSingle(),
    supabase.from("mentor_documents").select("doc_type, file_name, size_bytes").neq("status", "rejected"),
  ]);
  if (mentor.error) throw mentor.error;
  if (documents.error) throw documents.error;
  return { drafts: part(mentor.data?.onboarding_drafts), photoPath: (mentor.data?.photo_path ?? null) as string | null, documents: documents.data };
});

/** Everything the mentor saved in the onboarding steps. `saved` says which steps have a draft at all. */
export async function getOnboardingAnswers(): Promise<OnboardingAnswers & { saved: Record<"step1" | "step2" | "step3" | "step4", boolean> }> {
  const { drafts, documents } = await loadRow();
  const [one, two, three, four, five] = [part(drafts.step1), part(drafts.step2), part(drafts.step3), part(drafts.step4), part(drafts.step5)];
  const copy = (doc: "nda" | "moa"): MentorStep7Draft["nda"] => {
    const file = documents.find((d) => d.doc_type === doc);
    return file ? { name: file.file_name, size: file.size_bytes } : null;
  };
  return {
    saved: { step1: "step1" in drafts, step2: "step2" in drafts, step3: "step3" in drafts, step4: "step4" in drafts },
    step1: { fullName: text(one.fullName), city: text(one.city), state: text(one.state), linkedin: text(one.linkedin), phoneCountry: text(one.phoneCountry) || EMPTY_STEP1.phoneCountry, phone: text(one.phone) },
    step2: { designation: text(two.designation), organisation: text(two.organisation), experience: text(two.experience), bio: text(two.bio) },
    step3: { domains: list(three.domains), otherDomains: list(three.otherDomains), skills: list(three.skills), stages: list(three.stages) },
    step4: { model: text(four.model) || EMPTY_STEP4.model, note: text(four.note), days: list(four.days) },
    step5: { downloaded: { nda: part(five.downloaded).nda === true, moa: part(five.downloaded).moa === true }, signed: five.signed === true },
    step7: { nda: copy("nda"), moa: copy("moa") },
  };
}

/** Signed link (5 minutes) to the saved photo, or null. A photo that cannot be opened is simply not shown. */
export async function getMentorPhotoUrl(): Promise<string | null> {
  const { photoPath } = await loadRow();
  if (!photoPath) return null;
  const { data } = await (await createClient()).storage.from("photos").createSignedUrl(photoPath, 300);
  return data?.signedUrl ?? null;
}

/** The newest blank NDA and MoA AmpliNxt published. */
export async function getAgreementTemplates(): Promise<AgreementTemplates> {
  const { data, error } = await (await createClient())
    .from("mentor_agreement_templates")
    .select("kind, version, file_name")
    .neq("scan_status", "infected")
    .order("version", { ascending: false });
  if (error) throw error;
  const newest = (kind: "nda" | "moa") => {
    const row = data.find((t) => t.kind === kind);
    return row ? { version: row.version as number, fileName: row.file_name as string } : null;
  };
  return { nda: newest("nda"), moa: newest("moa") };
}

/** The first step that is not finished yet (wizard page numbers: 1, 2, 3, 4, 5, 7). */
export async function getFirstOpenStep(): Promise<number> {
  const a = await getOnboardingAnswers();
  const { profile } = await getMentorAccount();
  if (!a.step1.fullName || !a.step1.city || !a.step1.state || (!profile.phone && !a.step1.phone)) return 1;
  if (!a.step2.designation || !a.step2.organisation || !a.step2.experience || !a.step2.bio) return 2;
  if (a.step3.domains.length === 0 || a.step3.skills.length < 3) return 3;
  if (a.step4.days.length === 0 || (a.step4.model !== "pro-bono" && !a.step4.note.trim())) return 4;
  return a.step5.signed && a.step5.downloaded.nda && a.step5.downloaded.moa ? 7 : 5;
}
