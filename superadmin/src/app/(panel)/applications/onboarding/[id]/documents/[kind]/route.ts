/**
 * Opens one signed onboarding document (View / Download on the Verify documents page).
 *
 * Signed copies are in the private `onboarding-docs` bucket. This handler checks the session
 * and role, asks the server for a signed link that lives 5 minutes, and redirects the
 * browser there. `?download=1` asks for a download. The link always points at our
 * own Supabase server (`signedFileLink`), and every opening is in the audit log.
 */
import { NextResponse, type NextRequest } from "next/server";
import { requireSection } from "@/lib/auth/session";
import { getOnboardingDocumentUrl } from "@/lib/applications/onboarding";
import { ONBOARDING_DOC_KINDS, type OnboardingDocKind } from "@/lib/applications/types";
import { isRecordId } from "@/lib/ids";

/** Plain text answers for the rare failure cases (the file opens in its own tab). */
function textResponse(message: string, status: number) {
  return new NextResponse(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string; kind: string }> }) {
  // Role check first: no access → the No access page; no session → login.
  await requireSection("applications");
  const { id, kind } = await params;
  if (!isRecordId(id) || !(ONBOARDING_DOC_KINDS as readonly string[]).includes(kind)) return textResponse("This file was not found.", 404);
  const download = request.nextUrl.searchParams.get("download") === "1";

  let url: string | null;
  try {
    url = await getOnboardingDocumentUrl(id, kind as OnboardingDocKind, download);
  } catch (error) {
    // Server log only; never show backend details in the browser.
    console.error("[onboarding] document link failed:", error instanceof Error ? error.message : error);
    return textResponse("This file could not be opened. Close this tab and try again.", 502);
  }
  if (!url) return textResponse("This file was not found.", 404);
  return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "no-store" } });
}
