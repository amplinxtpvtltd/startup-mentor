/**
 * Investor Connect (SA-17, Superadmin PRD §6.7) — API seam. Server-only: import types only from client files.
 *
 * Connection rule (PRD §3): startups and investors never connect directly. AmpliNxt adds investors,
 * shares the profiles of startups that opted in, and decides each intro request in Requests → Investor → Startup.
 * Investor email is AmpliNxt-only (PRD §9): it is shown on this admin page and never sent to a startup;
 * a shared startup profile never contains the startup's email or phone.
 *
 * How it works (Super Admin only; every database function checks the role first and writes the audit row):
 *  - getInvestorConnect      `admin_investor_connect`. Startups listed = those that switched "visible to investors" on.
 *  - addInvestor             the login account is made with the service key, because `profiles` needs one. It gets NO
 *                            password and no email is sent: the investor portal does not exist yet, and how investors
 *                            join is an open question (Investor PRD).
 *  - shareStartupProfiles    `admin_share_startup_profiles` records the shares and returns only the parts each startup
 *                            ticked, never a contact detail. Those parts are emailed to the investor.
 */
import { sendMail } from "@/lib/server/mailer";
import { categoryLabel, stageLabel } from "@/lib/startupLabels";
import { must, toMs } from "@/lib/supabase/result";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

/** One investor (AmpliNxt view: includes the email). */
export interface Investor {
  id: string;
  fullName: string;
  firm: string;
  email: string;
}

/** One startup that opted in to be shown to investors. */
export interface OptedInStartup {
  id: string;
  name: string;
  /** Category the startup chose (e.g. "IoT sensors"). */
  domain: string;
  optedInAt: number;
  /** Investors this profile was already shared with. */
  sharedWith: { investorId: string; firm: string }[];
}

/** Everything the Investor Connect page shows. */
export interface InvestorConnect {
  pendingIntros: number;
  investors: Investor[];
  optIns: OptedInStartup[];
}

export type AddInvestorResult = { ok: true; id: string } | { ok: false; reason: "duplicate_email" };

/** Loads the whole Investor Connect page. */
export async function getInvestorConnect(): Promise<InvestorConnect> {
  const data = must("admin_investor_connect", await (await createClient()).rpc("admin_investor_connect")) as {
    pending_intros: number;
    investors: { id: string; name: string; firm: string; email: string }[];
    opt_ins: { id: string; name: string; category: string | null; opted_in_at: string; shared: { investor_id: string; firm: string }[] }[];
  };
  return {
    pendingIntros: data.pending_intros,
    investors: data.investors.map((i) => ({ id: i.id, fullName: i.name, firm: i.firm, email: i.email })),
    optIns: data.opt_ins.map((s) => ({
      id: s.id,
      name: s.name,
      domain: categoryLabel(s.category),
      optedInAt: toMs(s.opted_in_at),
      sharedWith: s.shared.map((x) => ({ investorId: x.investor_id, firm: x.firm })),
    })),
  };
}

/** Adds an investor (already checked by the server action). */
export async function addInvestor(input: { fullName: string; firm: string; email: string }): Promise<AddInvestorResult> {
  const supabase = await createClient();
  // The account is made with the service key, so check the caller's role in the database FIRST.
  if (!must("is_super_admin", await supabase.rpc("is_super_admin"))) throw new Error("not_allowed");

  const service = createServiceClient();
  // No password and an unconfirmed email: nobody can log in with this account.
  const created = await service.auth.admin.createUser({ email: input.email, email_confirm: false });
  if (created.error) {
    if (created.error.code === "email_exists") return { ok: false, reason: "duplicate_email" };
    throw new Error(`createUser: ${created.error.message}`);
  }
  const saved = await supabase.rpc("admin_add_investor", {
    p_user_id: created.data.user.id, p_full_name: input.fullName, p_firm: input.firm, p_email: input.email,
  });
  if (saved.error) {
    // Do not leave a login account behind without an investor.
    await service.auth.admin.deleteUser(created.data.user.id);
    throw new Error(`admin_add_investor: ${saved.error.message}`);
  }
  return { ok: true, id: saved.data as string };
}

/** One shared profile. A missing field was not shared by the startup, or was never filled in. */
interface SharedProfile {
  name: string;
  category?: string;
  stage?: string;
  city?: string;
  problem?: string;
  solution?: string;
  customer?: string;
  team?: string;
  traction?: string;
  valuation_inr?: number;
  deck?: boolean;
}

/** The email paragraphs of one startup. */
function profileText(p: SharedProfile): string[] {
  const facts = [
    [p.name, categoryLabel(p.category), stageLabel(p.stage), p.city].filter(Boolean).join(" · "),
    p.problem && `Problem: ${p.problem}`,
    p.solution && `Solution: ${p.solution}`,
    p.customer && `Customers: ${p.customer}`,
    p.team && `Team: ${p.team}`,
    p.traction && `Traction: ${p.traction}`,
    p.valuation_inr !== undefined && `Valuation: ₹${p.valuation_inr.toLocaleString("en-IN")}`,
    p.deck && "Pitch deck: ask AmpliNxt for it.",
  ];
  return facts.filter((line): line is string => Boolean(line));
}

/**
 * Shares the chosen opted-in startup profiles with one investor, and emails them.
 * `emailed: false` = the shares are saved but the email failed (sharing again sends it again).
 */
export async function shareStartupProfiles(input: { investorId: string; startupIds: string[] }): Promise<{ emailed: boolean }> {
  const data = must("admin_share_startup_profiles", await (await createClient()).rpc("admin_share_startup_profiles", {
    p_investor_id: input.investorId, p_startup_ids: input.startupIds,
  })) as { email: string; name: string; profiles: SharedProfile[] };
  const count = data.profiles.length;
  const emailed = await sendMail({
    template: "investor_profiles",
    to: data.email,
    subject: count === 1 ? `Startup profile: ${data.profiles[0]!.name}` : `${count} startup profiles from AmpliNxt`,
    lines: [
      `Hello ${data.name},`,
      `AmpliNxt shares ${count === 1 ? "this startup profile" : "these startup profiles"} with you.`,
      ...data.profiles.flatMap(profileText),
      "To meet a startup, contact AmpliNxt. AmpliNxt arranges every meeting.",
    ],
  });
  return { emailed };
}
