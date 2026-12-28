/**
 * Safe access to the browser's localStorage.
 *
 * Why a wrapper: storage can be switched off (private mode, strict settings) or
 * full, and then the plain browser calls throw errors. Every call here is wrapped
 * in try/catch, so a blocked storage never breaks a page. It just behaves as if
 * nothing was saved.
 *
 * Rules (project security rules):
 *  - Every key starts with "aeco." so our data never mixes with other sites' data.
 *  - Never store passwords, tokens, codes or other secrets here.
 *  - Real user data lives on the server. Browser storage is only for small
 *    screen conveniences (for example an unsent text draft), never as the
 *    source of truth for profiles, requests, approvals or access.
 */

const PREFIX = "aeco.";

/**
 * Sent on `window` after every save or delete in THIS tab. The browser's own
 * "storage" event only fires in OTHER tabs, so a screen that shows a saved value
 * can listen to this one too and update at once.
 */
export const STORAGE_EVENT = "aeco:storage";

/** Adds the "aeco." prefix unless the key already has it. */
const fullKey = (key: string) => (key.startsWith(PREFIX) ? key : PREFIX + key);

/** Tells screens in this tab that something was saved. */
const announce = () => window.dispatchEvent(new Event(STORAGE_EVENT));

/** Reads the saved text exactly as stored (not parsed). Returns null when nothing is saved or storage is blocked. */
export function readStoredRaw(key: string): string | null {
  if (typeof window === "undefined") return null; // server render: no browser storage
  try {
    return window.localStorage.getItem(fullKey(key));
  } catch {
    return null;
  }
}

/** Reads a saved value. Returns `fallback` when nothing is saved, the text is not valid JSON, or storage is blocked. */
export function readStored<T>(key: string, fallback: T): T {
  const raw = readStoredRaw(key);
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** Saves a value as JSON. Returns false when it could not be saved (storage blocked or full). */
export function writeStored(key: string, value: unknown): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(fullKey(key), JSON.stringify(value));
    announce();
    return true;
  } catch {
    return false;
  }
}

/** Deletes a saved value. Never throws. */
export function removeStored(key: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(fullKey(key));
    announce();
  } catch {
    /* storage blocked: nothing to remove */
  }
}
