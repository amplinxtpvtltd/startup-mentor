"use server";

/**
 * Server actions of the Onboarding tab and the Verify documents page (SA-13, Superadmin
 * PRD §6.3): upload the document templates, verify the signed copies, reject them.
 *
 * Each action checks the role (Super Admin / Reviewer may edit Applications), re-checks the
 * input on the server, calls the API seam through `safeAction` and refreshes the pages.
 * The database functions re-check the role and status and write the audit row.
 */
import { revalidatePath } from "next/cache";
import { canEdit } from "@/lib/auth/rbac";
import { requireSection } from "@/lib/auth/session";
import { safeAction, type ActionResult } from "@/lib/backend";
import { rejectOnboardingDocuments, replaceOnboardingTemplate, verifyOnboarding } from "@/lib/applications/onboarding";
import { reasonError } from "@/lib/applications/rules";
import { runDecision } from "@/lib/applications/runDecision";
import { ONBOARDING_DOC_KINDS, type OnboardingDocKind } from "@/lib/applications/types";
import { isRecordId } from "@/lib/ids";
import { adminRoutes } from "@/lib/routes";
import { readTemplateFiles } from "@/lib/server/templateFiles";

const NO_PERMISSION: ActionResult = { ok: false, message: "You do not have permission to do this." };
const BAD_INPUT: ActionResult = { ok: false, message: "Something in the form is not valid. Refresh the page and try again." };

const isDocKind = (value: unknown): value is OnboardingDocKind => (ONBOARDING_DOC_KINDS as readonly unknown[]).includes(value);

/** Refreshes the Onboarding tab, the record's Verify page and the Applications list counts. */
function refresh(onboardingId?: string) {
  revalidatePath(adminRoutes.applications());
  if (onboardingId) revalidatePath(adminRoutes.verifyDocs(onboardingId));
}

/** "Verify and mark Onboarded": both documents verified, the startup's full portal unlocks. */
export async function verifyOnboardingAction(onboardingId: unknown): Promise<ActionResult> {
  const session = await requireSection("applications");
  if (!canEdit(session.role, "applications")) return NO_PERMISSION;
  if (!isRecordId(onboardingId)) return BAD_INPUT;

  const result = await runDecision("verifyOnboarding", () => verifyOnboarding(onboardingId));
  refresh(onboardingId); // also after a refusal: the page then shows what changed meanwhile
  return result;
}

/** "Reject documents": at least one document and a reason (the startup sees it). */
export async function rejectOnboardingDocsAction(onboardingId: unknown, kinds: unknown, reason: unknown): Promise<ActionResult> {
  const session = await requireSection("applications");
  if (!canEdit(session.role, "applications")) return NO_PERMISSION;
  if (!isRecordId(onboardingId)) return BAD_INPUT;

  const fieldErrors: Record<string, string> = {};
  const validKinds = Array.isArray(kinds) && kinds.length > 0 && kinds.length <= 2 && kinds.every(isDocKind) && new Set(kinds).size === kinds.length;
  if (!validKinds) fieldErrors.documents = "Choose at least one document.";
  const problem = reasonError(reason);
  if (problem) fieldErrors.reason = problem;
  if (!validKinds || problem) return { ok: false, message: problem ?? "Choose at least one document.", fieldErrors };

  const result = await runDecision("rejectOnboardingDocuments", () =>
    rejectOnboardingDocuments(onboardingId, kinds as OnboardingDocKind[], (reason as string).trim()),
  );
  refresh(onboardingId); // also after a refusal: the page then shows what changed meanwhile
  return result;
}

/** "Save templates": FormData with an optional PDF under `agreement` and/or `terms`. */
export async function saveTemplatesAction(formData: FormData): Promise<ActionResult> {
  const session = await requireSection("applications");
  if (!canEdit(session.role, "applications")) return NO_PERMISSION;
  const read = await readTemplateFiles(formData, ONBOARDING_DOC_KINDS);
  if ("message" in read) return { ok: false, message: read.message };

  // One call per template; stop at the first failure so the message is accurate.
  for (const { kind, name, bytes } of read.files) {
    const result = await safeAction("replaceOnboardingTemplate", () => replaceOnboardingTemplate(kind, { name, bytes }));
    if (!result.ok) {
      refresh();
      return result;
    }
  }
  refresh();
  return { ok: true, data: undefined };
}
