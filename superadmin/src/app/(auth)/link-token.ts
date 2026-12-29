/**
 * Server-only helper for pages opened from an emailed one-time link
 * (reset password, accept invitation; Superadmin PRD §2.2, System Design §4).
 *
 * It reads the `?token=` value, rejects junk without calling the backend, then asks the
 * backend (`checkLinkToken`) whether the link is valid, expired or already used.
 * A backend failure becomes "error" (generic message on screen); the real reason is
 * logged on the server only. The token itself is never logged.
 */
import { checkLinkToken } from "@/lib/auth/api";
import type { LinkProblemKind } from "@/components/auth/LinkProblem";
import { isPlausibleToken } from "@/components/auth/newPassword";

/** The page's decision: show the form (with the invitation details) or a problem card. */
export type LinkState =
  | { state: "valid"; token: string; email: string; fullName?: string; role?: string }
  | { state: LinkProblemKind };

export async function loadLinkToken(kind: "reset" | "invite", token: string | string[] | undefined): Promise<LinkState> {
  // Missing, repeated or malformed token: same as an expired link (ask for a new one).
  if (!isPlausibleToken(token)) return { state: "expired" };

  try {
    const result = await checkLinkToken(kind, token);
    if (result.kind === "valid") {
      return { state: "valid", token, email: result.email, fullName: result.fullName, role: result.role };
    }
    return { state: result.kind };
  } catch (error) {
    console.error(`[auth] checkLinkToken (${kind}) failed:`, error instanceof Error ? error.message : "unknown error");
    return { state: "error" };
  }
}
