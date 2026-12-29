/**
 * Supabase connection settings, read from the environment (never hard-coded).
 *
 * Both values are browser-safe: the URL of the Supabase API gateway and the publishable
 * (anon) key. Row Level Security in the database protects the data, not this key.
 * The secret (service-role) key is read only by `requiredSetting`, on the server; it never reaches the browser.
 *
 * Local: put the values in `.env` (ignored by Git, see `.env.example`).
 * CI / production: they come from the GitLab CI variables as Docker build arguments.
 *
 * `NEXT_PUBLIC_*` values are written into the browser code at build time, so they must be
 * read with the full literal name (`process.env.NEXT_PUBLIC_X`), not through a variable key.
 */

/** Returns the Supabase URL and publishable key, or stops with a clear message when one is missing. */
export function supabaseSettings(): { url: string; key: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  // Fail loudly instead of sending requests to "undefined". The message names the settings
  // only, never their values.
  if (!url || !key) {
    throw new Error("Supabase is not configured: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.");
  }
  return { url, key };
}

/**
 * A setting only the server may read. Stops with a clear message when it is missing.
 * SUPABASE_SECRET_KEY: creates accounts, checks codes. PORTAL_SITE_URL: this app's address, for Google's way back.
 */
export function requiredSetting(name: "SUPABASE_SECRET_KEY" | "PORTAL_SITE_URL"): string {
  const value = process.env[name];
  if (!value) throw new Error(`Setting ${name} is missing on the server.`);
  return value;
}

/** Cookies are sent over HTTPS only, except on an http:// test server inside the office network. */
export function secureCookies(): boolean {
  return !(process.env.PORTAL_SITE_URL ?? "").startsWith("http://");
}
