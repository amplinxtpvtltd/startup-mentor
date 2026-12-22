/**
 * Offers to mentor a startup (Mentor PRD M-28 / M-29). The mentor offers; AmpliNxt reviews every offer
 * and makes the match. The startup is never told directly.
 *
 * ---- Before go-live (PRODUCTION: replace each body) ----
 *  - sendOffer: POST { startupId, focus, note } (the server checks the mentor has a free slot and has not already
 *    offered to this startup, and records who sent it and when).
 *  - withdrawOffer: POST { startupId } to withdraw an offer that AmpliNxt has not reviewed yet.
 *  - Then delete the `@/demo` folder (search "PROTOTYPE ONLY – remove before release").
 */
// PROTOTYPE ONLY – remove before release: the demo keeps offers in browser storage.
import { saveSentOffer, saveWithdrawnOffer } from "@/demo/mentor/mentorStore";

export async function withdrawOffer(startupId: string): Promise<void> {
  saveWithdrawnOffer(startupId); // PROTOTYPE ONLY – remove before release
}

export async function sendOffer(offer: { startupId: string; focus: string[]; note: string }): Promise<void> {
  saveSentOffer({ ...offer, at: Date.now() }); // PROTOTYPE ONLY – remove before release
}
