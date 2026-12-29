/**
 * Opens a mentor's signed NDA or MoA (View / Download on Mentor review and Association).
 *
 * Why a route and not a stored link: the files are in a private Storage bucket. This handler checks the
 * session and role, asks the server for a signed link that lives 5 minutes, and sends the browser there.
 * `?download=1` saves the file instead of opening it. Every opening is in the audit log.
 */
import { NextResponse, type NextRequest } from "next/server";
import { requireSection } from "@/lib/auth/session";
import { isRecordId } from "@/lib/ids";
import { getMentorDocumentUrl } from "@/lib/mentors/data";

/** Plain text answers for the rare failure cases (the file opens in its own tab). */
function textResponse(message: string, status: number) {
  return new NextResponse(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  // Role check first: no access → the No access page; no session → login.
  await requireSection("users");
  const { id } = await params;
  if (!isRecordId(id)) return textResponse("This file was not found.", 404);

  let url: string | null;
  try {
    url = await getMentorDocumentUrl(id, request.nextUrl.searchParams.get("download") === "1");
  } catch (error) {
    // Server log only; never show backend details in the browser.
    console.error("[mentors] document link failed:", error instanceof Error ? error.message : error);
    return textResponse("This file could not be opened. Close this tab and try again.", 502);
  }
  if (!url) return textResponse("This file was not found.", 404);
  return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "no-store" } });
}
