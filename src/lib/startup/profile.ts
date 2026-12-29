/**
 * The startup's one-page profile and how it is edited (Startup PRD S-17).
 *
 * The profile is made from the registration answers. Mentors and investors see it
 * (only what the startup chose to share, see Investor Connect).
 *
 * Edit rules (PRD S-17):
 *  - "Minor" fields publish straight away: location, website, LinkedIn, funding stage,
 *    business profile, traction, team, pitch deck.
 *  - "Key" fields need AmpliNxt's approval first: startup name, category, stage and the
 *    company documents. A request is created ("pending change") and the profile keeps the
 *    current value until AmpliNxt approves.
 *
 * The DATABASE decides which fields are "key", never the browser.
 *
 * This file is safe for the browser: types, rules and the actions a button calls.
 * The page data is loaded on the server in `profile.data.ts`.
 */
import { createClient } from "@/lib/supabase/client";
import { fileMime, uploadPrivateFile } from "@/lib/supabase/upload";
import type { CategoryKey, DomainKey, FundingKey, StageKey, TeamSizeKey } from "./options";

/** The five documents a startup uploads at registration. `key` documents need approval to replace. */
export type DocId = "pitch" | "coi" | "pan" | "gst" | "dpiit";

export interface DocRule {
  id: DocId;
  label: string;
  /** True = replacing it needs AmpliNxt's approval. */
  key: boolean;
  /** For the file picker. */
  accept: string;
  /** Allowed file types (MIME). */
  types: string[];
  maxMB: number;
}

export const DOC_RULES: readonly DocRule[] = [
  { id: "pitch", label: "Pitch deck", key: false, accept: "application/pdf,.pdf", types: ["application/pdf"], maxMB: 20 },
  { id: "coi", label: "Certificate of Incorporation", key: true, accept: "application/pdf,image/jpeg,.pdf,.jpg,.jpeg", types: ["application/pdf", "image/jpeg"], maxMB: 10 },
  { id: "pan", label: "Company PAN", key: true, accept: "application/pdf,image/jpeg,.pdf,.jpg,.jpeg", types: ["application/pdf", "image/jpeg"], maxMB: 10 },
  { id: "gst", label: "GST certificate", key: true, accept: "application/pdf,image/jpeg,.pdf,.jpg,.jpeg", types: ["application/pdf", "image/jpeg"], maxMB: 10 },
  { id: "dpiit", label: "DPIIT recognition", key: true, accept: "application/pdf,image/jpeg,.pdf,.jpg,.jpeg", types: ["application/pdf", "image/jpeg"], maxMB: 10 },
];

/** An uploaded company file: only the name and size are kept here (the file is in private storage). */
export interface StoredDoc {
  name: string;
  size: number;
}

/** A file picked in the edit form, waiting for "Save changes". */
export interface PickedDoc extends StoredDoc {
  file: File;
}

export interface Founder {
  name: string;
  role: string;
  email?: string;
  linkedin?: string;
}

export interface TeamMember {
  name: string;
  role: string;
}

/** Everything shown on the profile. */
export interface StartupProfile {
  name: string;
  foundedYear: string;
  hqCity: string;
  hqState: string;
  website: string;
  linkedin: string;
  category: CategoryKey;
  domains: DomainKey[];
  stage: StageKey;
  funding: FundingKey;
  founders: Founder[];
  teamSize: TeamSizeKey;
  members: TeamMember[];
  problem: string;
  solution: string;
  customer: string;
  model: string;
  traction: string;
  /** Valuation entered at registration (shared with investors only if the startup ticks it). */
  valuation?: string;
  competitors: string[];
  documents: Partial<Record<DocId, StoredDoc>>;
}

/** A key edit waiting for AmpliNxt's approval. */
export interface PendingChange {
  /** "name", "category", "stage" or "doc:<id>". */
  key: string;
  /** Words shown to the startup, e.g. "Category". */
  field: string;
  /** Current value as text. */
  from: string;
  /** Requested value as text. */
  to: string;
  /** The requested value itself (text, or a file record for documents). */
  value: unknown;
  /** When it was requested (milliseconds, UTC). */
  at: number;
}

export interface ProfileData {
  /** When the server prepared this data (milliseconds, UTC). */
  preparedAt: number;
  refId: string;
  profile: StartupProfile;
  pending: PendingChange[];
  /** When the profile was last saved (milliseconds, UTC), if ever. */
  savedAt?: number;
}

/** What the edit form sends. Key fields are included even when unchanged; the server compares. */
export interface ProfileEdits {
  profile: StartupProfile;
  /** Files picked in this edit. Company documents (key) become pending requests, the pitch deck publishes. */
  newDocs: Partial<Record<DocId, PickedDoc>>;
}

/** What the save did, for the confirmation message. */
export interface SaveResult {
  published: number;
  sent: number;
}

/**
 * Saves the edits: uploads the picked files first, then ONE database function checks every field,
 * publishes the minor changes and opens approval requests for the key ones.
 */
export async function saveProfileEdits(edits: ProfileEdits): Promise<SaveResult> {
  const supabase = createClient();
  const newDocs: Record<string, { path: string; name: string; size: number; mime: string }> = {};
  for (const [id, doc] of Object.entries(edits.newDocs)) {
    const path = await uploadPrivateFile(supabase, "startup-docs", doc.file);
    newDocs[id] = { path, name: doc.name, size: doc.size, mime: fileMime(doc.file) };
  }
  const { data, error } = await supabase
    .rpc("save_startup_profile", { p_profile: edits.profile, p_new_docs: newDocs })
    .single<SaveResult>();
  if (error) throw error;
  return data;
}

/** Withdraws the startup's own open request for one key field. */
export async function cancelPendingChange(key: string): Promise<void> {
  const { error } = await createClient().rpc("cancel_startup_profile_change", { p_key: key });
  if (error) throw error;
}
