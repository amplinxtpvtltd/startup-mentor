"use server";

/**
 * Investor Connect server actions (SA-17, Superadmin PRD §6.7): add an investor, share startup profiles.
 *
 * Every action: (1) checks the role (Super Admin edits Investor Connect, PRD §4.2), (2) re-checks every
 * input (the browser can be skipped), (3) calls the API seam through `safeAction` (errors become a safe
 * message; details stay in the server log), (4) refreshes the page. The database checks the same rules
 * again and writes the audit rows.
 */
import { revalidatePath } from "next/cache";
import { SHARE_MAX, checkAddInvestor, type AddInvestorInput } from "@/components/investors/rules";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { safeAction, type ActionResult } from "@/lib/backend";
import { addInvestor, shareStartupProfiles } from "@/lib/investors";
import { adminRoutes } from "@/lib/routes";

const NO_PERMISSION = "You do not have permission to do this.";
const ID_MAX = 64;

/** True for a non-empty id string of sane length (the database looks the id up). */
function isId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= ID_MAX;
}

/** Add investor pop-up (23a). No email is sent to the investor (there is no investor portal yet). */
export async function addInvestorAction(raw: AddInvestorInput): Promise<ActionResult<{ name: string }>> {
  const session = await requireSection("investors");
  if (!canEdit(session.role, "investors")) return { ok: false, message: NO_PERMISSION };

  // Rebuild the input from known string fields only.
  const input: AddInvestorInput = {
    name: typeof raw?.name === "string" ? raw.name : "",
    firm: typeof raw?.firm === "string" ? raw.firm : "",
    email: typeof raw?.email === "string" ? raw.email : "",
  };
  const errors = checkAddInvestor(input);
  if (Object.keys(errors).length > 0) return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: errors };

  const fullName = input.name.trim();
  const result = await safeAction("addInvestor", () =>
    addInvestor({ fullName, firm: input.firm.trim(), email: input.email.trim().toLowerCase() }),
  );
  if (!result.ok) return result;
  // Unique email is enforced by the database; say it under the field.
  if (!result.data.ok) {
    return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: { email: "This email already has an account." } };
  }

  revalidatePath(adminRoutes.investorConnect);
  return { ok: true, data: { name: fullName } };
}

/** Share startup profiles pop-up (23b): one investor, one or more opted-in startups. */
export async function shareStartupProfilesAction(investorId: string, startupIds: string[]): Promise<ActionResult<{ count: number; emailed: boolean }>> {
  const session = await requireSection("investors");
  if (!canEdit(session.role, "investors")) return { ok: false, message: NO_PERMISSION };

  if (!isId(investorId)) return { ok: false, message: "Choose an investor.", fieldErrors: { investor: "Choose an investor." } };
  if (!Array.isArray(startupIds) || startupIds.length === 0) {
    return { ok: false, message: "Tick at least one startup.", fieldErrors: { startups: "Tick at least one startup." } };
  }
  if (startupIds.length > SHARE_MAX || !startupIds.every(isId)) {
    return { ok: false, message: "The startup list is not valid. Reload the page and try again." };
  }
  // Drop repeats; the database checks that each startup opted in and the investor exists.
  const unique = [...new Set(startupIds)];

  const result = await safeAction("shareStartupProfiles", () => shareStartupProfiles({ investorId, startupIds: unique }));
  if (!result.ok) return result;

  revalidatePath(adminRoutes.investorConnect);
  return { ok: true, data: { count: unique.length, emailed: result.data.emailed } };
}
