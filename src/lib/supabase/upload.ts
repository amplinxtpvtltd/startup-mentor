/**
 * Uploads one file from the browser to a private Storage bucket.
 *
 * - The path is always "<user id>/<random name>.<ext>": the storage policies let a person write
 *   only inside their own folder, and the random name hides the original one.
 * - Size and type limits are enforced by the bucket itself; the screens check them only for
 *   quick feedback.
 * - Returns the stored path. The caller then records it with a database function, which checks
 *   the folder again.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

/** Random 32-character name. `crypto.randomUUID` is not used: browsers only offer it on HTTPS. */
function randomName(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** File type by content type, or by the file ending when the browser gives none. */
export function fileMime(file: File): string {
  if (file.type) return file.type;
  if (/\.pdf$/i.test(file.name)) return "application/pdf";
  if (/\.jpe?g$/i.test(file.name)) return "image/jpeg";
  if (/\.png$/i.test(file.name)) return "image/png";
  return "";
}

const ENDINGS: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" };

export async function uploadPrivateFile(supabase: SupabaseClient, bucket: string, file: File): Promise<string> {
  const mime = fileMime(file);
  const ending = ENDINGS[mime];
  if (!ending) throw new Error("file_type_not_allowed");

  const { data, error: userError } = await supabase.auth.getUser();
  if (userError || !data.user) throw userError ?? new Error("not_signed_in");

  const path = `${data.user.id}/${randomName()}.${ending}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: mime, upsert: false });
  if (error) throw error;
  return path;
}
