"use server";

/**
 * SOPs server actions (SA-18, Superadmin PRD §6.8): Save (upload / update), Publish, Delete.
 *
 * Each action:
 *  1. checks the session and the role FIRST (`requireSection` + `canEdit`; the database refuses too),
 *  2. checks every input again (the browser check is only feedback),
 *  3. calls the API seam through `safeAction` (errors become a safe message; details stay in the server log),
 *  4. refreshes the SOPs page on success.
 * The audit row is written by the database function behind each seam call (PRD §9).
 *
 * File size: a 10 MB PDF fits the server-action body limit set in next.config.ts
 * (`experimental.serverActions.bodySizeLimit`).
 */
import { revalidatePath } from "next/cache";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { safeAction, type ActionResult } from "@/lib/backend";
import { adminRoutes } from "@/lib/routes";
import { deleteSop, getSop, publishSop, saveSop } from "@/lib/sops";
import { checkSopFields, checkSopFile } from "@/components/sops/sopRules";
import { isRecordId } from "@/lib/ids";

const NO_PERMISSION: ActionResult = { ok: false, message: "You do not have permission to do this." };
const NOT_FOUND: ActionResult = { ok: false, message: "This SOP no longer exists. Refresh the page." };

/** Role check shared by every SOP action: Super Admin only (PRD §4.2). Returns null when allowed. */
async function denyUnlessEditor(): Promise<ActionResult | null> {
  const session = await requireSection("sops");
  return canEdit(session.role, "sops") ? null : NO_PERMISSION;
}

/**
 * Reads the first 5 bytes of the upload and checks the PDF signature "%PDF-".
 * Why: the file name and type come from the browser and can lie; this is a cheap
 * server-side check before the file goes to storage (there is no virus scan yet).
 */
async function looksLikePdf(file: File): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  return String.fromCharCode(...head) === "%PDF-";
}

/**
 * "Save SOP" from the Upload / Update pop-up.
 * Form fields: id (update only), title, version, publish ("on" = Published), file (PDF),
 * keepFile ("1" = update without a new file keeps the current one).
 */
export async function saveSopAction(formData: FormData): Promise<ActionResult> {
  const denied = await denyUnlessEditor();
  if (denied) return denied;

  // Read the fields as plain strings; anything else counts as empty.
  const text = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };
  const rawId = formData.get("id");
  const title = text("title").trim();
  const version = text("version").trim();
  const status = text("publish") === "on" ? "published" : "draft";
  const keepFile = text("keepFile") === "1";
  const upload = formData.get("file");
  const file = upload instanceof File && upload.size > 0 ? upload : undefined;

  // Update: the SOP must exist, and the new version must differ from the live one.
  let currentVersion: string | undefined;
  let id: string | undefined;
  if (rawId !== null && rawId !== "") {
    if (!isRecordId(rawId)) return NOT_FOUND;
    const lookup = await safeAction("getSop", () => getSop(rawId));
    if (!lookup.ok) return lookup;
    if (!lookup.data) return NOT_FOUND;
    id = rawId;
    currentVersion = lookup.data.version;
  }

  // Same rules as the browser form.
  const fieldErrors: Record<string, string> = { ...checkSopFields(title, version, currentVersion) };
  if (file) {
    const fileError = checkSopFile(file) ?? ((await looksLikePdf(file)) ? null : "Choose a PDF file.");
    if (fileError) fieldErrors.file = fileError;
  } else if (!id || !keepFile) {
    // A new SOP always needs a file; an update needs one when the current file was removed.
    fieldErrors.file = "Choose a PDF file.";
  }
  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, message: "Check the highlighted fields.", fieldErrors };
  }

  const result = await safeAction("saveSop", () => saveSop({ id, title, version, status, file }));
  if (!result.ok) return result;
  revalidatePath(adminRoutes.sops);
  if (result.data === "not_found") return NOT_FOUND;
  if (result.data === "same_version") {
    // Someone else saved this version between opening the form and "Save SOP".
    const message = "This version was just saved by someone else. Use a new version.";
    return { ok: false, message, fieldErrors: { version: message } };
  }
  return { ok: true, data: undefined };
}

/** "Publish" on a Draft row: startups see the SOP at once. */
export async function publishSopAction(id: string): Promise<ActionResult> {
  const denied = await denyUnlessEditor();
  if (denied) return denied;
  if (!isRecordId(id)) return NOT_FOUND;

  const result = await safeAction("publishSop", () => publishSop(id));
  if (!result.ok) return result;
  revalidatePath(adminRoutes.sops);
  return result.data ? { ok: true, data: undefined } : NOT_FOUND;
}

/** "Delete" (after the confirm pop-up): removes the SOP and its file; startups lose access at once. */
export async function deleteSopAction(id: string): Promise<ActionResult> {
  const denied = await denyUnlessEditor();
  if (denied) return denied;
  if (!isRecordId(id)) return NOT_FOUND;

  const result = await safeAction("deleteSop", () => deleteSop(id));
  if (!result.ok) return result;
  revalidatePath(adminRoutes.sops);
  return result.data ? { ok: true, data: undefined } : NOT_FOUND;
}
