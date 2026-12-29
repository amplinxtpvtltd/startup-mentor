/** Loads the startup's own profile (Startup PRD S-17) on the server. RLS: own rows only. */
import { createClient } from "@/lib/supabase/server";
import { toMs } from "@/lib/supabase/values";
import type { CategoryKey, DomainKey, FundingKey, StageKey, TeamSizeKey } from "./options";
import type { DocId, PendingChange, ProfileData, StoredDoc } from "./profile";

export async function getStartupProfile(): Promise<ProfileData> {
  const supabase = await createClient();
  const { data: s, error } = await supabase
    .from("startups")
    .select(
      "id, ref_id, name, founded_year, hq_city, hq_state, website, linkedin, category, domains, stage, funding, team_size, problem, solution, customer, business_model, traction, valuation_inr, competitors, updated_at",
    )
    .single();
  if (error) throw error;

  const [team, documents, pending] = await Promise.all([
    supabase.from("startup_team").select("kind, name, role, email, linkedin").eq("startup_id", s.id).order("position"),
    supabase.from("startup_documents").select("doc_type, file_name, size_bytes").eq("startup_id", s.id),
    supabase
      .from("requests")
      .select("payload, created_at")
      .eq("type", "profile_change")
      .eq("status", "pending")
      .order("created_at"),
  ]);
  for (const result of [team, documents, pending]) if (result.error) throw result.error;

  const docs: Partial<Record<DocId, StoredDoc>> = {};
  for (const d of documents.data ?? []) {
    if (d.file_name) docs[d.doc_type as DocId] = { name: d.file_name, size: d.size_bytes ?? 0 };
  }

  return {
    preparedAt: Date.now(),
    refId: s.ref_id ?? "",
    savedAt: toMs(s.updated_at),
    profile: {
      name: s.name ?? "",
      foundedYear: s.founded_year ?? "",
      hqCity: s.hq_city ?? "",
      hqState: s.hq_state ?? "",
      website: s.website ?? "",
      linkedin: s.linkedin ?? "",
      category: s.category as CategoryKey,
      domains: (s.domains ?? []) as DomainKey[],
      stage: s.stage as StageKey,
      funding: s.funding as FundingKey,
      teamSize: s.team_size as TeamSizeKey,
      founders: (team.data ?? [])
        .filter((t) => t.kind === "founder")
        .map((t) => ({ name: t.name, role: t.role, email: t.email ?? undefined, linkedin: t.linkedin ?? undefined })),
      members: (team.data ?? []).filter((t) => t.kind === "member").map((t) => ({ name: t.name, role: t.role })),
      problem: s.problem ?? "",
      solution: s.solution ?? "",
      customer: s.customer ?? "",
      model: s.business_model ?? "",
      traction: s.traction ?? "",
      valuation: s.valuation_inr === null ? undefined : String(s.valuation_inr),
      competitors: s.competitors ?? [],
      documents: docs,
    },
    pending: (pending.data ?? []).map((r) => {
      const p = r.payload as Partial<PendingChange>;
      return { key: p.key ?? "", field: p.field ?? "", from: p.from ?? "", to: p.to ?? "", value: p.value, at: toMs(r.created_at) };
    }),
  };
}
