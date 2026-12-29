/**
 * Settings of the Superadmin server, read from the environment (never hard-coded).
 * The messages name a missing setting, never its value.
 */

/** Public Supabase address and publishable key (Row Level Security protects the data, not this key). */
export function supabaseSettings(): { url: string; key: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Supabase is not configured: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.");
  return { url, key };
}

/** A setting only the server may read (secret key, mail password...). Stops when it is missing. */
export function requiredSetting(name: "SUPABASE_SECRET_KEY" | "ADMIN_SITE_URL" | "PORTAL_SITE_URL"): string {
  const value = process.env[name];
  if (!value) throw new Error(`Setting ${name} is missing on the server.`);
  return value;
}

/**
 * Whether cookies carry the `Secure` flag (sent over HTTPS only). On unless ADMIN_SITE_URL
 * is an http:// address, which is only for a test server inside the office network:
 * browsers drop Secure cookies there and nobody could log in.
 */
export function secureCookies(): boolean {
  return !(process.env.ADMIN_SITE_URL ?? "").startsWith("http://");
}
