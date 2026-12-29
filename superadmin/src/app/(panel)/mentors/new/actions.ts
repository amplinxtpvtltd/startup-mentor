"use server";

/**
 * Add mentor (Superadmin PRD §6.4 "Add mentor (direct)") — the final "Create mentor" action.
 *
 * Input: FormData with `profile` (JSON of the wizard's fields) and the files `photo` (optional),
 * `nda` and `moa`. Everything is checked again here: role, JSON shape, every step's rules,
 * the domain list, and each file's type, size and real file signature (a renamed .exe is refused).
 * Then the seam creates the Active mentor and returns the sign-in details ONCE.
 *
 * Secrets: the temporary password / set-password link only passes through this function on its
 * way to the screen. It is never logged or stored here (the backend keeps only a hash).
 *
 * Size: two 10 MB PDFs + a 2 MB photo exceed Next.js's 1 MB default body limit for server actions;
 * `experimental.serverActions.bodySizeLimit` in next.config.ts is set to 24 MB (the reverse proxy must allow it too).
 */
import { revalidatePath } from "next/cache";
import { type ActionResult, safeAction } from "@/lib/backend";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { adminRoutes } from "@/lib/routes";
import { createMentor, getAddMentorOptions } from "@/lib/mentors/accounts";
import type { IssuedCredential } from "@/lib/mentors/model";
import { checkDocuments, checkExpertise, checkPersonal, checkPhoto, checkProfessional, parseProfile, type FieldErrors } from "@/lib/mentors/rules";

const NO_PERMISSION = "You do not have permission to do this.";
const FIX_FIELDS = "Some details need fixing. The step with the problem is open.";

/** First bytes of each allowed file type ("magic numbers"). */
const SIGNATURES: Record<string, number[][]> = {
  "application/pdf": [[0x25, 0x50, 0x44, 0x46, 0x2d]], // %PDF-
  "image/png": [[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  "image/jpeg": [[0xff, 0xd8, 0xff]],
};

/** True when the file's first bytes match its declared type (the declared type alone can be faked). */
async function hasSignature(file: File): Promise<boolean> {
  const expected = SIGNATURES[file.type];
  if (!expected) return false;
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  return expected.some((sig) => sig.every((byte, i) => head[i] === byte));
}

/** A FormData entry as a File, or null when missing / empty / not a file. */
function fileOf(form: FormData, key: string): File | null {
  const value = form.get(key);
  return value instanceof File && value.size > 0 ? value : null;
}

/** Create mentor: returns the sign-in details once, or field errors keyed like the wizard's fields. */
export async function createMentorAction(form: FormData): Promise<ActionResult<IssuedCredential>> {
  const session = await requireSection("users");
  if (!canEdit(session.role, "users")) return { ok: false, message: NO_PERMISSION };

  // 1. The typed fields: JSON of a known shape only.
  const rawProfile = form.get("profile");
  if (typeof rawProfile !== "string" || rawProfile.length > 20_000) return { ok: false, message: FIX_FIELDS };
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawProfile);
  } catch {
    return { ok: false, message: FIX_FIELDS };
  }
  const profile = parseProfile(parsed);
  if (!profile) return { ok: false, message: FIX_FIELDS };
  if (!profile.otherOpen) profile.otherDomains = [];

  // 2. The admin-managed domain list, to check the picked domains against.
  const options = await safeAction("load add-mentor options", () => getAddMentorOptions());
  if (!options.ok) return options;

  // 3. Every step's rules, and the files.
  const photo = fileOf(form, "photo");
  const nda = fileOf(form, "nda");
  const moa = fileOf(form, "moa");
  const fieldErrors: FieldErrors = {
    ...checkPersonal(profile),
    ...checkProfessional(profile),
    ...checkExpertise(profile, options.data.domains),
    ...checkDocuments({ nda, moa }),
  };
  const photoError = checkPhoto(photo);
  if (photoError) fieldErrors.photo = photoError;
  // Real file content must match the type (only checked when type and size already passed).
  if (photo && !fieldErrors.photo && !(await hasSignature(photo))) fieldErrors.photo = "Photo must be a PNG or JPG up to 2 MB.";
  if (nda && !fieldErrors.nda && !(await hasSignature(nda))) fieldErrors.nda = "File must be a PDF up to 10 MB.";
  if (moa && !fieldErrors.moa && !(await hasSignature(moa))) fieldErrors.moa = "File must be a PDF up to 10 MB.";
  if (Object.keys(fieldErrors).length || !nda || !moa) return { ok: false, message: FIX_FIELDS, fieldErrors };

  // 4. Create: account, files, audit rows, and the one-time secret.
  const result = await safeAction("create mentor", () => createMentor(profile, { photo, nda, moa }));
  if (!result.ok) return result;
  if (result.data.status === "email_taken") {
    return { ok: false, message: FIX_FIELDS, fieldErrors: { email: "This email is already added or invited." } };
  }
  revalidatePath(adminRoutes.mentors());
  revalidatePath(adminRoutes.users);
  return { ok: true, data: result.data.credential };
}
