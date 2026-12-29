"use server";

/**
 * Sends the application (Startup PRD S-07 → S-08).
 * `send_registration` runs as the signed-in founder: it checks every required answer, document and consent,
 * issues the reference ID, tells the AmpliNxt team and writes the audit row, all in one transaction.
 */
import { after } from "next/server";
import { sendMail } from "@/lib/server/mailer";
import { createClient } from "@/lib/supabase/server";

/** "closed" = no intake is open today; "refused" = an answer was not accepted; "failed" = server problem. */
export type SubmitResult = { status: "ok" | "closed" | "refused" | "failed" };

/** The database's own words for "an answer is missing or wrong". */
const REFUSED = new Set(["invalid_founders", "invalid_members", "missing_documents", "consent_required", "invalid_contact_person"]);

export async function submitRegistration(): Promise<SubmitResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("send_registration");
  if (error) {
    if (error.message === "already_submitted") return { status: "ok" }; // second click, or another tab
    if (error.message === "no_open_cohort") return { status: "closed" };
    // Class 22 / 23 = a value broke a rule of the tables (too short, bad link).
    if (REFUSED.has(error.message) || /^2[23]/.test(error.code ?? "")) {
      console.warn("[register] submit refused:", error.code, error.message);
      return { status: "refused" };
    }
    console.error("[register] submit failed:", error.code, error.message);
    return { status: "failed" };
  }

  const refId = (data as { ref_id: string }[])[0]?.ref_id ?? "";
  const { data: auth } = await supabase.auth.getUser();
  const email = auth.user?.email;
  // Sent after the answer, so a slow mail server does not hold the founder. A failure is in `email_log`.
  if (email) {
    after(() => sendMail({
      template: "application_receipt", to: email, subject: `Application received (${refId})`,
      lines: ["We have received your application.", `Your reference ID is ${refId}. Keep it for any question about your application.`, "AmpliNxt reviews every application. You can follow the status after you log in."],
    }));
  }
  return { status: "ok" };
}
