/**
 * Offers to mentor a startup (Mentor PRD M-28 / M-29). The mentor offers; AmpliNxt reviews every offer
 * and makes the match. The startup is never told directly.
 *
 * ---- Before go-live (PRODUCTION: replace each body) ----
 *  - sendOffer: POST { startupId, focus, note } (the server checks the mentor has a free slot and has not already
 *    offered to this startup, and records who sent it and when).
 *  - withdrawOffer: POST { startupId } to withdraw an offer that AmpliNxt has not reviewed yet.
 */
import { notConnected } from "@/lib/backend";

// Not connected yet: replace with the Supabase call described above.
export async function withdrawOffer(startupId: string): Promise<void> {
  void startupId;
  return notConnected("withdrawOffer");
}

// Not connected yet: replace with the Supabase call described above.
export async function sendOffer(offer: { startupId: string; focus: string[]; note: string }): Promise<void> {
  void offer;
  return notConnected("sendOffer");
}
