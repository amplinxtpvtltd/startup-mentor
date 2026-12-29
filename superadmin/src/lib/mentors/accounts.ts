/**
 * Mentor accounts (Superadmin PRD §6.4): invite, add directly, and sign-in details. Server-only.
 *
 * The database functions are in migration `20261229140000_admin_mentors_users.sql` (see `./data.ts`).
 * The secret key is used only to create a login account, set its password and upload a new mentor's files,
 * and always AFTER a database function checked the caller's role.
 *
 * Secrets (temporary password, links) are made here, returned or emailed once, and never saved or logged:
 * the database keeps only a hash.
 */
import { randomInt, randomUUID } from "node:crypto";
import { hashToken, keyedHash, newToken } from "@/lib/server/tokens";
import { refusal, toMs } from "@/lib/supabase/result";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { DOMAIN_LABELS, domainKeys, experienceBand, stageKeys } from "./catalog";
import { call, isUuid } from "./data";
import { mailCredential, mailInvitation, setPasswordLink } from "./mails";
import type { IssuedCredential, SignInMethod } from "./model";
import type { AddMentorProfile } from "./rules";

// ---------- Invite ----------

/** Sends an invitation. Conflicts come back as a status, not an error, so the form can say why. */
export async function inviteMentor(input: { name: string; email: string }): Promise<{ status: "sent" } | { status: "already_invited" } | { status: "already_user" }> {
  const token = newToken();
  const answer = (await call("admin_invite_mentor", { p_name: input.name, p_email: input.email, p_token_hash: hashToken(token) })) as "sent" | "already_invited" | "already_user";
  if (answer === "sent" && !(await mailInvitation(input, token))) {
    // Nobody received the link: take the invitation back, so the same person can be invited again.
    await call("admin_cancel_mentor_invitation", { p_token_hash: hashToken(token) });
    throw new Error("the invitation email could not be sent");
  }
  return { status: answer };
}

// ---------- Add mentor ----------

/** Lists for the Add mentor wizard: the same innovation domains as in the Startup / Mentor app. */
export async function getAddMentorOptions(): Promise<{ domains: string[] }> {
  return { domains: [...DOMAIN_LABELS] };
}

/** Files of a new mentor, already checked by the server action (type, size, file signature). */
export interface NewMentorFiles {
  photo: File | null;
  nda: File;
  moa: File;
}

/** 16 random characters with every kind the password rules ask for. Look-alikes (0/O, 1/l/I) are left out. */
function newTemporaryPassword(): string {
  const sets = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnpqrstuvwxyz", "23456789", "!#%*+=?@"];
  const all = sets.join("");
  const pick = (from: string) => from.charAt(randomInt(from.length));
  const rest = Array.from({ length: 12 }, () => pick(all));
  // Put the four required characters at random places.
  return sets.map(pick).reduce((text, char) => {
    const at = randomInt(text.length + 1);
    return text.slice(0, at) + char + text.slice(at);
  }, rest.join(""));
}

/** What the database keeps for a temporary password (keyed: useless without the server's secret key). */
const passwordHash = (password: string) => keyedHash("mentor-temporary-password", password);

const ENDING: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" };

/** Creates an Active mentor and returns the sign-in details ONCE. Nothing is left behind when a step fails. */
export async function createMentor(
  profile: AddMentorProfile,
  files: NewMentorFiles,
): Promise<{ status: "created"; credential: IssuedCredential } | { status: "email_taken" }> {
  // 1. Role check and "is this email free?", in the database, before the secret key is used.
  if ((await call("admin_check_mentor_email", { p_email: profile.email })) !== "free") return { status: "email_taken" };

  // 2. The login account. With a set-password link it has no password until the mentor chooses one.
  const isLink = profile.method === "link";
  const token = newToken();
  const password = newTemporaryPassword();
  const service = createServiceClient();
  const account = await service.auth.admin.createUser({ email: profile.email, email_confirm: true, ...(isLink ? {} : { password }) });
  if (account.error) {
    if (account.error.code === "email_exists") return { status: "email_taken" };
    throw new Error(`createUser: ${account.error.message}`);
  }
  const userId = account.data.user.id;

  // Every uploaded file is remembered, so a later failure can remove it again.
  const uploaded: { bucket: string; path: string }[] = [];
  async function upload(bucket: string, file: File): Promise<string> {
    const path = `${userId}/${randomUUID().replaceAll("-", "")}.${ENDING[file.type] ?? "bin"}`;
    const { error } = await service.storage.from(bucket).upload(path, file, { contentType: file.type });
    if (error) throw new Error(`upload to ${bucket}: ${error.message}`);
    uploaded.push({ bucket, path });
    return path;
  }
  async function undo() {
    for (const file of uploaded) await service.storage.from(file.bucket).remove([file.path]);
    const { error } = await service.auth.admin.deleteUser(userId);
    if (error) console.error("[mentors] a half-made login account could not be deleted:", userId, error.message);
  }

  try {
    // 3. The files (private buckets; the folder is the mentor's own id).
    const documents = [
      { type: "nda", path: await upload("mentor-docs", files.nda), name: files.nda.name, size: files.nda.size },
      { type: "moa", path: await upload("mentor-docs", files.moa), name: files.moa.name, size: files.moa.size },
    ];
    const photoPath = files.photo ? await upload("photos", files.photo) : null;

    // 4. Everything else in one transaction.
    const answer = await (await createClient()).rpc("admin_create_mentor", {
      p_user_id: userId,
      p_profile: {
        fullName: profile.fullName,
        email: profile.email,
        phone: `${profile.countryCode}${profile.phone.replace(/\D/g, "")}`,
        city: profile.city,
        state: profile.state,
        linkedin: profile.linkedin ? new URL(profile.linkedin).href : "",
        designation: profile.designation,
        organisation: profile.organisation,
        experience: experienceBand(Number(profile.experience)),
        bio: profile.bio,
        domains: domainKeys(profile.domains),
        otherDomains: profile.otherDomains,
        skills: profile.skills,
        stages: stageKeys(profile.stages),
      },
      p_photo_path: photoPath,
      p_documents: documents,
      p_method: profile.method,
      p_secret_hash: isLink ? hashToken(token) : passwordHash(password),
    });
    if (refusal("admin_create_mentor", answer, ["email_taken"])) {
      await undo(); // someone else used this email a moment ago
      return { status: "email_taken" };
    }
    const saved = answer.data as { mentor_id: string; expires_at: string };
    return {
      status: "created",
      credential: {
        mentorId: saved.mentor_id,
        mentorName: profile.fullName,
        username: profile.email,
        method: profile.method,
        secret: isLink ? setPasswordLink(token) : password,
        expiresAt: toMs(saved.expires_at),
      },
    };
  } catch (error) {
    await undo();
    throw error;
  }
}

/** New temporary password or set-password link for an admin-added mentor. Null = unknown mentor, or blocked. */
export async function reissueMentorCredential(mentorId: string): Promise<IssuedCredential | null> {
  if (!isUuid(mentorId)) return null;
  const token = newToken();
  const password = newTemporaryPassword();
  // The database knows which method this mentor has, so it gets both hashes and keeps the right one.
  const saved = (await call("admin_reissue_mentor_credential", { p_mentor_id: mentorId, p_password_hash: passwordHash(password), p_token_hash: hashToken(token) })) as {
    user_id: string;
    full_name: string;
    email: string;
    method: SignInMethod;
    expires_at: string;
  } | null;
  if (!saved) return null;

  if (saved.method === "password") {
    const { error } = await createServiceClient().auth.admin.updateUserById(saved.user_id, { password });
    if (error) throw new Error(`updateUserById: ${error.message}`);
  }
  return {
    mentorId,
    mentorName: saved.full_name,
    username: saved.email,
    method: saved.method,
    secret: saved.method === "link" ? setPasswordLink(token) : password,
    expiresAt: toMs(saved.expires_at),
  };
}

/**
 * Emails the just-issued secret to the mentor. `invalid` = it is not the one last issued, or it has expired.
 * The browser sends the secret back, so it is compared with the stored hash: no other text can be emailed.
 */
export async function emailMentorCredential(mentorId: string, secret: string): Promise<{ status: "sent" } | { status: "invalid" }> {
  if (!isUuid(mentorId)) return { status: "invalid" };
  // A link counts only when it is exactly our own page with that token (never another address).
  const token = secret.split("?token=")[1] ?? "";
  const isOurLink = token !== "" && secret === setPasswordLink(token);
  const found = (await call("admin_share_mentor_credential", {
    p_mentor_id: mentorId,
    p_password_hash: passwordHash(secret),
    p_token_hash: isOurLink ? hashToken(token) : "",
  })) as { full_name: string; email: string; method: SignInMethod; expires_at: string } | null;
  if (!found) return { status: "invalid" };
  if (!(await mailCredential({ name: found.full_name, email: found.email }, found.method, secret, toMs(found.expires_at)))) {
    throw new Error("the sign-in details could not be emailed");
  }
  return { status: "sent" };
}
