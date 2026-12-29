/**
 * Supabase connection settings, read from the environment (never hard-coded).
 *
 * Both values are browser-safe: the URL of the Supabase API gateway and the publishable
 * (anon) key. Row Level Security in the database protects the data, not this key.
 * The secret (service-role) key is NOT read here and must never reach the browser.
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
