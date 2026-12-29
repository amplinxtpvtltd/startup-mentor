/**
 * Offers to mentor a startup (Mentor PRD M-28 / M-29). The mentor offers; AmpliNxt reviews every offer
 * and makes the match. The startup is never told directly.
 *
 * Both actions are database functions: they check that the mentor is active, has a free slot and has not
 * already offered, and they write the audit row.
 */
import { createClient } from "@/lib/supabase/client";

/** Why the database refused an offer, in words for the mentor. */
const REFUSALS: Record<string, string> = {
  no_free_slot: "You have no free slot. Startups you mentor and offers still in review both count. Withdraw an offer or raise your limit in your profile.",
  already_offered: "You have already offered to mentor this startup.",
  already_assigned: "AmpliNxt has already assigned this startup to you.",
  startup_unavailable: "This startup is no longer in the list.",
  not_active: "Your association with AmpliNxt has ended, so you can't send offers.",
};

/** Sends an offer. Returns the reason in words when it was refused, or null when it was sent. */
export async function sendOffer(offer: { startupId: string; focus: string[]; note: string }): Promise<string | null> {
  const { error } = await createClient().rpc("send_mentor_offer", { p_startup_id: offer.startupId, p_focus: offer.focus, p_note: offer.note.trim() });
  if (!error) return null;
  const refused = REFUSALS[error.message];
  if (refused) return refused;
  throw error;
}

/** Takes back an offer that AmpliNxt has not reviewed yet. */
export async function withdrawOffer(startupId: string): Promise<void> {
  const { error } = await createClient().rpc("withdraw_mentor_offer", { p_startup_id: startupId });
  if (error) throw error;
}
