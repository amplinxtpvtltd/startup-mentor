/**
 * Opens one document of an application (View / Download on the Application detail page).
 *
 * Why a route and not a stored link: application files are in a private Storage bucket.
 * This handler checks the session and role, asks the server for a signed link that lives
 * 5 minutes, and redirects the browser there. `?download=1` asks for a download.
 * The link always points at our own Supabase server (`signedFileLink`), and every opening is in the audit log.
 */
import { NextResponse, type NextRequest } from "next/server";
import { requireSection } from "@/lib/auth/session";
import { getApplicationDocumentUrl } from "@/lib/applications/review";
import { isRecordId } from "@/lib/ids";

/** Plain text answers for the rare failure cases (the file opens in its own tab). */
function textResponse(message: string, status: number) {
  return new NextResponse(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string; docId: string }> }) {
  // Role check first: no access → the No access page; no session → login.
  await requireSection("applications");
  const { id, docId } = await params;
  if (!isRecordId(id) || !isRecordId(docId)) return textResponse("This file was not found.", 404);
  const download = request.nextUrl.searchParams.get("download") === "1";

  let url: string | null;
  try {
    url = await getApplicationDocumentUrl(id, docId, download);
  } catch (error) {
    // Server log only; never show backend details in the browser.
    console.error("[applications] document link failed:", error instanceof Error ? error.message : error);
    return textResponse("This file could not be opened. Close this tab and try again.", 502);
  }
  if (!url) return textResponse("This file was not found.", 404);
  return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "no-store" } });
}
