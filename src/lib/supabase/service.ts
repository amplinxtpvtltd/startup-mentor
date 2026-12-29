/**
 * Supabase client with the SECRET (service-role) key. It skips Row Level Security, so use it
 * only for what a signed-in person cannot do: signup and reset codes,
 * creating accounts, one-time links, the email log. Never import this from a "use client" file.
 */
import { createClient } from "@supabase/supabase-js";
import { requiredSetting, supabaseSettings } from "./env";

export function createServiceClient() {
  if (typeof window !== "undefined") throw new Error("The service client is for the server only.");
  return createClient(supabaseSettings().url, requiredSetting("SUPABASE_SECRET_KEY"), {
    // No stored session: this client belongs to the server, not to a person.
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
