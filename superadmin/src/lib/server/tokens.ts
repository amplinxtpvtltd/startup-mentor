/** One-time codes and link tokens. Server-only. Plain values are emailed once and never stored or logged. */
import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";
import { requiredSetting } from "@/lib/supabase/env";

/** A new link token (256 random bits, safe in an address). */
export const newToken = (): string => randomBytes(32).toString("base64url");

/** What the database keeps for a link token. The token is long and random, so a plain hash is enough. */
export const hashToken = (token: string): string => createHash("sha256").update(token).digest("hex");

/** A new 6-digit code. */
export const newCode = (): string => String(randomInt(0, 1_000_000)).padStart(6, "0");

/**
 * Keyed hash, for short or guessable values (a 6-digit code, an email, an IP address).
 * Without the server's secret key nobody can try all values against a stolen database.
 */
export const keyedHash = (...parts: string[]): string =>
  createHmac("sha256", requiredSetting("SUPABASE_SECRET_KEY")).update(parts.join("\n")).digest("hex");
