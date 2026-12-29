/**
 * Google sends the browser back here with a one-time code (PRD S-02, M-02).
 *
 * The code is exchanged for a session (Supabase checks it against a secret kept in an httpOnly cookie), then:
 *  - an account of this role          → its dashboard;
 *  - an account of the other role     → signed out, login page of the right portal;
 *  - a team or suspended account      → signed out, signup page with "Google sign-in failed";
 *  - no account yet                   → "Complete signup" (phone and consent);
 *  - from an invitation, other email  → signed out, back to the invitation with a message.
 */
import { NextResponse, type NextRequest } from "next/server";
import { INVITE_COOKIE, findInvitation } from "@/lib/auth/flow";
import { isRole, parseRole } from "@/lib/auth/role";
import { completeSignupPath, dashboardPath, loginPath, signupPath } from "@/lib/auth/routes";
import { requiredSetting } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

export async function GET(request: NextRequest) {
  const role = parseRole(request.nextUrl.searchParams.get("role") ?? undefined);
  // Addresses are built from our own setting, never from the request's Host header.
  const go = (path: string) => NextResponse.redirect(new URL(path, requiredSetting("PORTAL_SITE_URL")));
  const failed = signupPath(role, { google: "failed" });

  const code = request.nextUrl.searchParams.get("code");
  if (!code) return go(failed); // the person pressed Cancel at Google
  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user?.email) return go(failed);

  const db = createServiceClient();
  const { data: profile, error: profileError } = await db.from("profiles").select("role, status").eq("id", data.user.id).maybeSingle();
  if (profileError) {
    console.error("[auth] callback profile:", profileError.message);
    await supabase.auth.signOut({ scope: "local" });
    return go(failed);
  }

  if (profile) {
    if (profile.status === "active" && profile.role === role) return go(dashboardPath(role));
    await supabase.auth.signOut({ scope: "local" });
    return go(profile.status === "active" && isRole(profile.role) ? loginPath(profile.role) : failed);
  }

  const inviteToken = request.cookies.get(INVITE_COOKIE)?.value;
  if (inviteToken) {
    const invitation = await findInvitation(db, inviteToken);
    if (invitation.status !== "valid" || invitation.email.toLowerCase() !== data.user.email.toLowerCase()) {
      await supabase.auth.signOut({ scope: "local" });
      return go(`/accept-invite?token=${encodeURIComponent(inviteToken)}&google=mismatch`);
    }
  }
  return go(completeSignupPath(role));
}
