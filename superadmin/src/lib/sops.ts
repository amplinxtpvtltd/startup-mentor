/**
 * SOPs (SA-18, Superadmin PRD §6.8; prototype `sops.html`) — API seam. Server-only.
 *
 * Standard operating procedures that AmpliNxt publishes for startups. The database view `published_sops`
 * gives startups the Published ones only (which portal page shows them is PRD open question 6).
 *
 * Data: table `sops` (its policy lets only the Super Admin read it) and the private Storage bucket `sop`
 * (PDF, 10 MB, Super Admin only). Changes go through `admin_save_sop`, `admin_publish_sop` and
 * `admin_delete_sop`, which write the audit row. A PDF is uploaded under a new random name first; the row
 * then points to it, and only after that is the replaced file removed. So a failure half-way never leaves
 * an SOP without its file. There is no virus scan yet.
 */
import { must, toMs } from "@/lib/supabase/result";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/uuid";
import type { SopStatus } from "@/lib/status";

/** Draft = only the team sees it; Published = startups see it (labels and colours: `@/lib/status`). */
export type { SopStatus };

/** One SOP row as the list shows it. */
export interface Sop {
  id: string;
  title: string;
  /** Free text such as "v1", "v2". */
  version: string;
  /** Original file name of the stored PDF (shown in the Update pop-up). */
  fileName: string;
  status: SopStatus;
  /** Last change (ms since 1970, UTC). */
  updatedAt: number;
}

/** What "Save SOP" sends to the database function (already validated by the action). */
export interface SaveSopInput {
  /** Missing = a new SOP; set = update of that SOP. */
  id?: string;
  title: string;
  version: string;
  status: SopStatus;
  /** A new PDF (already checked: PDF, under 10 MB). Missing on update = keep the current file. */
  file?: File;
}

/** Result of "Save SOP": saved, deleted by someone else, or someone else just saved this version. */
export type SaveSopOutcome = "ok" | "not_found" | "same_version";

type Db = Awaited<ReturnType<typeof createClient>>;
const BUCKET = "sop";
const COLUMNS = "id, title, version, file_name, status, updated_at";

/** Database row → screen row. */
const toSop = (r: { id: string; title: string; version: string; file_name: string; status: string; updated_at: string }): Sop => ({
  id: r.id, title: r.title, version: r.version, fileName: r.file_name, status: r.status === "published" ? "published" : "draft", updatedAt: toMs(r.updated_at),
});

/** The file name people see: no path or control characters, at most 120 characters, still ending in .pdf. */
function displayName(name: string): string {
  const clean = name.replace(/[\u0000-\u001f\u007f\\/]/g, "_");
  return clean.length <= 120 ? clean : `${clean.slice(0, 116)}.pdf`;
}

/** Removes a file no SOP points to any more. A failure is logged: nobody can open the file through the app. */
async function removeFile(supabase: Db, path: string): Promise<void> {
  const { data, error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error || data.length === 0) console.error(`[sops] file ${path} was not removed from storage:`, error?.message ?? "not found");
}

/** All SOPs, newest change first. */
export async function getSops(): Promise<Sop[]> {
  return must("sops", await (await createClient()).from("sops").select(COLUMNS).order("updated_at", { ascending: false })).map(toSop);
}

/** One SOP, or null when the id does not exist (used to re-check an update on the server). */
export async function getSop(id: string): Promise<Sop | null> {
  if (!isUuid(id)) return null;
  const row = must("sops", await (await createClient()).from("sops").select(COLUMNS).eq("id", id).maybeSingle());
  return row ? toSop(row) : null;
}

/** Creates or updates an SOP (uploads the file first when there is a new one). Writes the audit row. */
export async function saveSop(input: SaveSopInput): Promise<SaveSopOutcome> {
  const supabase = await createClient();
  const path = input.file ? `${crypto.randomUUID()}.pdf` : null;
  if (input.file && path) {
    const { error } = await supabase.storage.from(BUCKET).upload(path, input.file, { contentType: "application/pdf" });
    if (error) throw new Error(`sop upload: ${error.message}`);
  }
  const answer = await supabase.rpc("admin_save_sop", {
    p_id: input.id ?? null, p_title: input.title, p_version: input.version, p_status: input.status,
    p_file_path: path, p_file_name: input.file ? displayName(input.file.name) : null,
  });
  const saved = answer.error ? null : (answer.data as { outcome: SaveSopOutcome; old_path: string | null });
  // Saved: the replaced file is not needed any more. Refused: take the new file away again. Without any
  // answer from the database (no error code) we cannot know whether it was saved, so the file stays.
  const unused = saved ? (saved.outcome === "ok" ? saved.old_path : path) : answer.error?.code ? path : null;
  if (unused) await removeFile(supabase, unused);
  if (!saved) must("admin_save_sop", answer); // throws with the database's reason
  return saved?.outcome ?? "not_found";
}

/** Publishes a draft at once. Writes the audit row. False = the SOP no longer exists. */
export async function publishSop(id: string): Promise<boolean> {
  if (!isUuid(id)) return false;
  return must("admin_publish_sop", await (await createClient()).rpc("admin_publish_sop", { p_id: id })) as boolean;
}

/** Deletes an SOP and its stored file. Writes the audit row. False = the SOP no longer exists. */
export async function deleteSop(id: string): Promise<boolean> {
  if (!isUuid(id)) return false;
  const supabase = await createClient();
  const path = must("admin_delete_sop", await supabase.rpc("admin_delete_sop", { p_id: id })) as string | null;
  if (path === null) return false;
  await removeFile(supabase, path);
  return true;
}
