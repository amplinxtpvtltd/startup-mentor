"use server";

/**
 * Users (SA-30) — server actions: Approve / Block / Unblock, Export CSV, Add investor.
 *
 * Each action: role check first (section "users", edit), then every input is checked
 * again here (the browser check is only feedback), then the API seam is called through
 * `safeAction` (errors become a safe message), then the list is refreshed.
 * The database repeats the role check (RLS) and writes the audit rows.
 */
import { revalidatePath } from "next/cache";
import { type ActionResult, safeAction } from "@/lib/backend";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { isRecordId } from "@/lib/ids";
import { adminRoutes } from "@/lib/routes";
import { isValidEmail, isValidName } from "@/lib/validation";
import { changeUsersStatus, createInvestor, exportUsers, type StatusChangeResult, type UserStatusChange } from "@/lib/users/data";
import { usersToCsv } from "@/lib/users/csv";

const NO_PERMISSION = "You do not have permission to do this.";
/** Most rows one bulk action may touch (largest page size is 50). */
const MAX_IDS = 50;

/** Keeps a clean list of ids, or null when the browser sent something unexpected. */
function cleanIds(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_IDS) return null;
  if (!value.every(isRecordId)) return null;
  return Array.from(new Set(value));
}

/** Approve, Block or Unblock one user (row menu) or the ticked users (bulk bar). */
export async function changeUsersStatusAction(ids: unknown, change: unknown): Promise<ActionResult<StatusChangeResult>> {
  const session = await requireSection("users");
  if (!canEdit(session.role, "users")) return { ok: false, message: NO_PERMISSION };

  const list = cleanIds(ids);
  if (!list) return { ok: false, message: "Select at least one user." };
  if (change !== "approve" && change !== "block" && change !== "unblock") return { ok: false, message: "Choose an action." };

  const result = await safeAction("change users status", () => changeUsersStatus(list, change as UserStatusChange));
  // Refresh after an error too: the change can be saved while a later step (closing the login) failed.
  revalidatePath(adminRoutes.users);
  revalidatePath(adminRoutes.mentors());
  return result;
}

/**
 * Export CSV of the ticked users. The server reads the rows itself (the browser only sends ids)
 * and the backend writes the audit row for the export (PRD §9). Returns the file text; the
 * browser only saves it.
 */
export async function exportUsersCsvAction(ids: unknown): Promise<ActionResult<{ fileName: string; csv: string; count: number }>> {
  const session = await requireSection("users");
  if (!canEdit(session.role, "users")) return { ok: false, message: NO_PERMISSION };

  const list = cleanIds(ids);
  if (!list) return { ok: false, message: "Select at least one user." };

  const result = await safeAction("export users", () => exportUsers(list));
  if (!result.ok) return result;
  return { ok: true, data: { fileName: "users.csv", csv: usersToCsv(result.data), count: result.data.length } };
}

/**
 * Add investor (Add user → Investor). Investors belong to Investor Connect, which is
 * Super Admin only (PRD §4.2), so both sections must allow editing.
 */
export async function addInvestorAction(input: { fullName?: unknown; firm?: unknown; email?: unknown }): Promise<ActionResult> {
  const session = await requireSection("users");
  if (!canEdit(session.role, "users") || !canEdit(session.role, "investors")) return { ok: false, message: NO_PERMISSION };

  const fullName = typeof input.fullName === "string" ? input.fullName.trim() : "";
  const firm = typeof input.firm === "string" ? input.firm.trim() : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";

  // Same rules as the pop-up: all three required, firm 2 to 80 characters, valid email.
  const fieldErrors: Record<string, string> = {};
  if (!isValidName(fullName)) fieldErrors.fullName = "Enter a name.";
  if (firm.length < 2 || firm.length > 80) fieldErrors.firm = "Enter the firm.";
  if (!isValidEmail(email)) fieldErrors.email = "Enter a valid email address.";
  if (Object.keys(fieldErrors).length) return { ok: false, message: "Check the highlighted fields.", fieldErrors };

  const result = await safeAction("add investor", () => createInvestor({ fullName, firm, email }));
  if (!result.ok) return result;
  if (result.data.status === "email_taken") {
    return { ok: false, message: "Check the highlighted fields.", fieldErrors: { email: "This email is already in Users." } };
  }
  revalidatePath(adminRoutes.users);
  revalidatePath(adminRoutes.investorConnect);
  return { ok: true, data: undefined };
}
