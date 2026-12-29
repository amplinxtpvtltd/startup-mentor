/**
 * Supabase client for Client Components (code that runs in the browser).
 *
 * The login session is kept in cookies (not localStorage), so the server, the proxy and
 * the browser all see the same signed-in person. `createBrowserClient` returns one shared
 * client per page, so calling `createClient()` many times is cheap.
 *
 * Every query made with it runs as the signed-in person: RLS decides what they may see.
 */
import { createBrowserClient } from "@supabase/ssr";
import { supabaseSettings } from "./env";

export function createClient() {
  const { url, key } = supabaseSettings();
  return createBrowserClient(url, key);
}
