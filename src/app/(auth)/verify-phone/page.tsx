import { redirect } from "next/navigation";
import { parseRole } from "@/lib/auth/role";
import { afterSignupPath } from "@/lib/auth/routes";

/**
 * Phone code check (Startup PRD S-03a, Mentor PRD M-05).
 * Switched off: no SMS / WhatsApp provider is chosen yet, so nobody can receive a code (`phoneStepReady`
 * in `lib/auth/flow.ts`). An old link goes on to the first page after signup, which checks the login itself.
 */
export default async function VerifyPhonePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  redirect(afterSignupPath(parseRole((await searchParams).role)));
}
