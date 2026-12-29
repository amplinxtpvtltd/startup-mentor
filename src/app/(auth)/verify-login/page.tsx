import { redirect } from "next/navigation";
import { parseRole } from "@/lib/auth/role";
import { loginPath } from "@/lib/auth/routes";

/**
 * Login code (PRD S-05). Startup and mentor login has no second step (System Design §4, decided 15 Dec 2026),
 * so an old link to this page opens the login page.
 */
export default async function VerifyLoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  redirect(loginPath(parseRole((await searchParams).role)));
}
