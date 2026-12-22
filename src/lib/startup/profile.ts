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
 * ---- Before go-live (PRODUCTION: replace each body) ----
 *  - getStartupProfile: the `startups` row of the signed-in startup (+ `startup_team`, `startup_documents`) and its
 *    open `requests` of type `profile_change`. RLS: own rows only.
 *  - saveProfileEdits: ONE server function that validates every field (lengths, https links, file type and size),
 *    writes minor edits, creates / replaces `requests` rows for key edits, and writes an audit row.
 *    The browser must never decide which fields are "key": the server does.
 *  - cancelPendingChange: deletes the startup's own open request.
 *  - Approval / rejection happens in the Superadmin panel. The demo has "Approve all / Reject all" buttons instead.
 *  - Then delete the `@/demo` folder (search "PROTOTYPE ONLY – remove before release").
 */
// PROTOTYPE ONLY – remove before release: fake data / behaviour used until Supabase is connected.
import {
  buildDemoProfile,
  demoApprovePending,
  demoCancelPending,
  demoRejectPending,
  demoSaveEdits,
} from "@/demo/startup/profileDemo";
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
  newDocs: Partial<Record<DocId, StoredDoc>>;
}

/** What the save did, for the confirmation message. */
export interface SaveResult {
  published: number;
  sent: number;
}

export async function getStartupProfile(): Promise<ProfileData> {
  return buildDemoProfile(Date.now()); // PROTOTYPE ONLY – remove before release
}

export async function saveProfileEdits(edits: ProfileEdits): Promise<SaveResult> {
  return demoSaveEdits(edits); // PROTOTYPE ONLY – remove before release
}

export async function cancelPendingChange(key: string): Promise<void> {
  demoCancelPending(key); // PROTOTYPE ONLY – remove before release
}

/** PROTOTYPE ONLY – remove before release: plays AmpliNxt approving every pending change. */
export const approveAllPending = demoApprovePending;
/** PROTOTYPE ONLY – remove before release: plays AmpliNxt rejecting every pending change. */
export const rejectAllPending = demoRejectPending;
