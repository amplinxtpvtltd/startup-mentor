/**
 * Portal API: what the shell (not a specific page) asks the backend to do.
 * Both calls run in the browser as the signed-in person; RLS allows only their own rows.
 */
import type { Role } from "@/lib/auth/role";
import { createClient } from "@/lib/supabase/client";

/** Support message limits (characters). The database enforces the same limits. */
export const SUPPORT_MIN = 10;
export const SUPPORT_MAX = 500;

/** Marks notifications as read. `allReadIds` is the full list of read ids after the change. */
export async function markNotificationsRead(role: Role, allReadIds: string[]): Promise<void> {
  void role; // the signed-in session already says whose notifications these are
  if (allReadIds.length === 0) return;
  const { error } = await createClient()
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .in("id", allReadIds)
    .is("read_at", null); // keep the first read time of the ones already read
  if (error) throw error;
}

/** Sends a message to the AmpliNxt support team. `page` is the page the person was on. */
export async function sendSupportMessage(input: { message: string; page: string }): Promise<void> {
  const supabase = createClient();
  const { data: profile, error: profileError } = await supabase.from("profiles").select("id, role").single();
  if (profileError) throw profileError;
  // The policy checks that sender and role really are the signed-in person's.
  const { error } = await supabase.from("support_messages").insert({
    sender_id: profile.id,
    sender_role: profile.role,
    page: input.page.slice(0, 200),
    message: input.message,
  });
  if (error) throw error;
}
