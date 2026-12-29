/**
 * Makes a web address safe to show as a link.
 *
 * A link typed by a user could start with "javascript:" or another unsafe
 * scheme. Only https addresses are allowed; everything else returns null and
 * is simply not shown as a link.
 */
export function safeHttpsUrl(value: string | undefined | null): string | null {
  try {
    const url = new URL((value ?? "").trim());
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

/** True when `value` is empty or a full https link (used by forms: the field is optional). */
export function isOptionalHttpsUrl(value: string): boolean {
  const text = value.trim();
  return text === "" || safeHttpsUrl(text) !== null;
}

/** "https://www.example.com/x" becomes "example.com" (what is shown as the link text). */
export function displayHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/**
 * A signed file link from our own Supabase Storage, or null. Its address may be plain http on the
 * review server, so it is compared with the configured Supabase address instead of requiring https.
 */
export function safeStorageUrl(value: string | undefined | null): string | null {
  try {
    const url = new URL(value ?? "");
    const own = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    return url.origin === own.origin && url.pathname.startsWith("/storage/v1/") ? url.href : null;
  } catch {
    return null;
  }
}
