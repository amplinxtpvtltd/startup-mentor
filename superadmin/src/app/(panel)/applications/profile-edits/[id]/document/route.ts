/**
 * Opens the NEW file of a document change (View / Download on the Profile edit page), so AmpliNxt
 * can check it before approving. Same steps as the other document links: session and role, a
 * signed link that lives 5 minutes to our own Supabase server, redirect. Every opening is in the
 * audit log.
 */
import { NextResponse, type NextRequest } from "next/server";
import { requireSection } from "@/lib/auth/session";
import { getProfileEditDocumentUrl } from "@/lib/applications/profileEdits";
import { isRecordId } from "@/lib/ids";

/** Plain text answers for the rare failure cases (the file opens in its own tab). */
function textResponse(message: string, status: number) {
  return new NextResponse(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  // Role check first: no access → the No access page; no session → login.
  await requireSection("applications");
  const { id } = await params;
  if (!isRecordId(id)) return textResponse("This file was not found.", 404);

  let url: string | null;
  try {
    url = await getProfileEditDocumentUrl(id, request.nextUrl.searchParams.get("download") === "1");
  } catch (error) {
    // Server log only; never show backend details in the browser.
    console.error("[profile-edits] document link failed:", error instanceof Error ? error.message : error);
    return textResponse("This file could not be opened. Close this tab and try again.", 502);
  }
  if (!url) return textResponse("This file was not found.", 404);
  return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "no-store" } });
}
