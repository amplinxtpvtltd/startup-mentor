"use client";

import { useEffect, useState, useTransition } from "react";
import { createMentorAction } from "@/app/(panel)/mentors/new/actions";
import { Alert } from "@/components/ui/Alert";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import type { IssuedCredential } from "@/lib/mentors/model";
import {
  checkDocuments,
  checkExpertise,
  checkPdf,
  checkPersonal,
  checkPhoto,
  checkProfessional,
  EMPTY_PROFILE,
  LIMITS,
  MENTOR_DOCS,
  type AddMentorProfile,
  type FieldErrors,
  type MentorDocKey,
} from "@/lib/mentors/rules";
import { adminRoutes } from "@/lib/routes";
import { CredentialsBox } from "../CredentialsBox";
import { StepDocuments } from "./StepDocuments";
import { StepExpertise } from "./StepExpertise";
import { StepPersonal } from "./StepPersonal";
import { StepProfessional } from "./StepProfessional";
import { StepReview } from "./StepReview";

const STEPS = ["Personal", "Professional", "Expertise", "Documents", "Review"] as const;

/** Which step each field lives on (to open the right step when the server finds a problem). */
const FIELD_STEP: Record<string, number> = {
  photo: 1, fullName: 1, email: 1, phone: 1, city: 1, state: 1, linkedin: 1,
  designation: 2, organisation: 2, experience: 2, bio: 2,
  domains: 3, skills: 3, stages: 3,
  nda: 4, moa: 4,
};
const fieldsOf = (step: number) => Object.keys(FIELD_STEP).filter((k) => FIELD_STEP[k] === step);

/**
 * Add mentor — full-page 5-step wizard (prototype add-mentor.html, PRD §6.4).
 *
 * State lives in this component only (no storage, no draft on the server): leaving the page
 * discards it, and the browser asks first while something is typed. Next checks the open step;
 * Back and the step buttons move between reached steps. "Create mentor" sends everything to the
 * server action, which checks it all again. On success the sign-in details are shown ONCE.
 */
export function AddMentorWizard({ domains }: { domains: string[] }) {
  const [profile, setProfile] = useState<AddMentorProfile>(EMPTY_PROFILE);
  const [photo, setPhoto] = useState<File | null>(null);
  const [docs, setDocs] = useState<Record<MentorDocKey, File | null>>({ nda: null, moa: null });
  const [fileErrors, setFileErrors] = useState<FieldErrors>({});
  const [otherText, setOtherText] = useState("");
  const [skillText, setSkillText] = useState("");
  const [step, setStep] = useState(1);
  const [reached, setReached] = useState(1);
  const [shown, setShown] = useState<Record<string, boolean>>({});
  const [serverErrors, setServerErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [credential, setCredential] = useState<IssuedCredential | null>(null);
  const [pending, startTransition] = useTransition();

  // Own domains count only while "Other" is ticked.
  const effective: AddMentorProfile = { ...profile, otherDomains: profile.otherOpen ? profile.otherDomains : [] };
  const local: FieldErrors = {
    ...checkPersonal(effective),
    ...checkProfessional(effective),
    ...checkExpertise(effective, domains),
    ...checkDocuments(docs),
    // Problems found when a file was picked (empty text = no problem).
    ...Object.fromEntries(Object.entries(fileErrors).filter(([, text]) => text)),
  };
  const dirty = JSON.stringify(profile) !== JSON.stringify(EMPTY_PROFILE) || !!photo || !!docs.nda || !!docs.moa;

  // Ask before leaving the page while there is unsaved work (the draft is not kept anywhere).
  useEffect(() => {
    if (!dirty || credential) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, credential]);

  /** Server message first, else the local rule once the field was touched or Next was pressed. */
  const errorOf = (key: string) => serverErrors[key] || (shown[key] ? local[key] : undefined);
  const touch = (key: string) => setShown((s) => ({ ...s, [key]: true }));
  function set(patch: Partial<AddMentorProfile>) {
    setProfile((p) => ({ ...p, ...patch }));
    setServerErrors((e) => {
      const next = { ...e };
      for (const key of Object.keys(patch)) delete next[key === "countryCode" ? "phone" : key];
      return next;
    });
  }

  /** Photo picked: checked at once (PNG / JPG ≤ 2 MB); a bad file is not kept. */
  function onPhoto(file: File | null) {
    const error = checkPhoto(file);
    setFileErrors((e) => ({ ...e, photo: error ?? "" }));
    setServerErrors((e) => ({ ...e, photo: "" }));
    touch("photo");
    if (!error) setPhoto(file);
  }

  /** NDA / MoA picked: checked at once (PDF ≤ 10 MB); a bad file is not kept. */
  function onDoc(key: MentorDocKey, file: File | null) {
    if (!file) return;
    const label = MENTOR_DOCS.find((d) => d.key === key)?.label ?? "document";
    const error = checkPdf(file, label);
    setFileErrors((e) => ({ ...e, [key]: error ?? "" }));
    setServerErrors((e) => ({ ...e, [key]: "" }));
    touch(key);
    if (!error) setDocs((d) => ({ ...d, [key]: file }));
  }

  /** Adds a typed own domain (≤ 5, no duplicates, not already in the list). Returns the new list. */
  function addOther(): string[] {
    const value = otherText.trim();
    if (!value) return profile.otherDomains;
    touch("domains");
    const taken = [...domains, ...profile.otherDomains].some((d) => d.toLowerCase() === value.toLowerCase());
    if (taken) {
      setOtherText("");
      return profile.otherDomains;
    }
    if (profile.otherDomains.length >= LIMITS.otherDomainsMax) {
      setServerErrors((e) => ({ ...e, domains: `You can add up to ${LIMITS.otherDomainsMax} other domains.` }));
      return profile.otherDomains;
    }
    const next = [...profile.otherDomains, value.slice(0, LIMITS.otherDomainMax)];
    set({ otherDomains: next });
    setOtherText("");
    return next;
  }

  /** Adds a skill from the box or a suggestion (≤ 15, ≤ 40 characters, duplicates ignored). Returns the new list. */
  function addSkill(raw?: string): string[] {
    const value = (raw ?? skillText).replace(/,/g, "").trim().slice(0, LIMITS.skillMax);
    if (raw === undefined) setSkillText("");
    if (!value) return profile.skills;
    touch("skills");
    if (profile.skills.some((s) => s.toLowerCase() === value.toLowerCase()) || profile.skills.length >= LIMITS.skillsMax) return profile.skills;
    const next = [...profile.skills, value];
    set({ skills: next });
    return next;
  }

  /** Opens a step and scrolls to the top so the new card is in view. */
  function go(n: number) {
    setStep(n);
    setReached((r) => Math.max(r, n));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /** Next: on Step 3, half-typed texts are added first (PRD); then the open step must be valid. */
  function next() {
    let current = effective;
    if (step === 3) current = { ...current, otherDomains: profile.otherOpen ? addOther() : [], skills: addSkill() };
    const errors =
      step === 1 ? { ...checkPersonal(current), ...(fileErrors.photo ? { photo: fileErrors.photo } : {}) }
      : step === 2 ? checkProfessional(current)
      : step === 3 ? checkExpertise(current, domains)
      : checkDocuments(docs);
    setShown((s) => ({ ...s, ...Object.fromEntries(fieldsOf(step).map((k) => [k, true])) }));
    if (Object.values(errors).some(Boolean)) {
      setMessage("Fix the highlighted fields to continue.");
      return;
    }
    setMessage(null);
    go(step + 1);
  }

  /** Create mentor: send everything; on field errors open the first step that has one. */
  function create() {
    const firstBad = [1, 2, 3, 4].find((s) => fieldsOf(s).some((k) => local[k]));
    if (firstBad) {
      setShown(Object.fromEntries(Object.keys(FIELD_STEP).map((k) => [k, true])));
      setMessage("Some details need fixing. The step with the problem is open.");
      go(firstBad);
      return;
    }
    const form = new FormData();
    form.set("profile", JSON.stringify(effective));
    if (photo) form.set("photo", photo);
    if (docs.nda) form.set("nda", docs.nda);
    if (docs.moa) form.set("moa", docs.moa);
    setMessage(null);
    startTransition(async () => {
      const result = await createMentorAction(form);
      if (result.ok) {
        setCredential(result.data);
        // The files are no longer needed in memory once the server has them.
        setPhoto(null);
        setDocs({ nda: null, moa: null });
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      setMessage(result.message);
      if (result.fieldErrors) {
        setServerErrors(result.fieldErrors);
        const bad = Object.keys(result.fieldErrors).map((k) => FIELD_STEP[k] ?? 5);
        go(Math.min(...bad));
      }
    });
  }

  const stepProps = { profile, set, errorOf, touch };
  const done = credential !== null;

  return (
    <div>
      {/* Stepper: only steps already reached can be opened; disabled after the mentor is created. */}
      <nav aria-label="Steps" className="mt-5 flex items-center gap-2 overflow-x-auto pb-1">
        {STEPS.map((label, i) => {
          const n = i + 1;
          const current = n === step && !done;
          const open = n <= reached && !done;
          const style = current
            ? "bg-primary-container border-primary-container text-on-primary"
            : n < step || done ? "bg-green-bg border-transparent text-green-text"
            : open ? "bg-surface-card border-outline-variant text-on-surface"
            : "bg-surface-card border-border-subtle text-text-caption/70 cursor-not-allowed";
          return (
            <button key={label} type="button" disabled={!open || current || pending} onClick={() => go(n)} aria-current={current ? "step" : undefined}
              className={`h-11 lg:h-9 px-3 rounded-full inline-flex items-center gap-1.5 text-label-md whitespace-nowrap shrink-0 border ${style}`}>
              {n < step || done ? <Icon name="check" size={16} /> : <span className="tabular-nums">{n}</span>}
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
      <p className="text-label-md text-text-caption mt-3" aria-live="polite">
        {done ? "Mentor created" : `Step ${step} of 5 — ${STEPS[step - 1]}`}
      </p>
      <div className="h-1 rounded-full bg-border-subtle mt-2 overflow-hidden" aria-hidden="true">
        <div className="h-1 rounded-full bg-primary-container transition-[width] duration-300" style={{ width: `${done ? 100 : step * 20}%` }} />
      </div>

      <div className="mt-3">
        {message && !done && <Alert className="mb-3">{message}</Alert>}
        {done ? (
          // Shown once. Leaving the page drops it for good (only a hash is stored on the server).
          <section aria-label="Sign-in details" className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-5 lg:p-6 flex flex-col gap-4 animate-up">
            <Alert tone="success" className="mb-0">
              {credential.mentorName} is now an active mentor. Share the sign-in details below.
            </Alert>
            <CredentialsBox
              credential={credential}
              leaveNote="Leave this page and it cannot be shown again. You can make a new one later from Mentors."
              done={<ButtonLink href={adminRoutes.mentors()} className="h-12 sm:h-11">Done</ButtonLink>}
            />
          </section>
        ) : step === 1 ? (
          <StepPersonal {...stepProps} photo={photo} onPhoto={onPhoto} />
        ) : step === 2 ? (
          <StepProfessional {...stepProps} />
        ) : step === 3 ? (
          <StepExpertise {...stepProps} domains={domains} otherText={otherText} setOtherText={setOtherText} addOther={() => void addOther()} skillText={skillText} setSkillText={setSkillText} addSkill={(v) => void addSkill(v)} />
        ) : step === 4 ? (
          <StepDocuments docs={docs} onFile={onDoc} errorOf={errorOf} />
        ) : (
          <StepReview profile={profile} photo={photo} docs={docs} onEdit={go} onMethod={(method) => set({ method })} />
        )}
      </div>

      {/* Buttons. Website: under the card. Mobile: fixed at the bottom (spacer keeps content clear). */}
      {!done && (
        <>
          <div className="lg:hidden h-20" aria-hidden="true" />
          <div className="fixed lg:static bottom-0 inset-x-0 z-20 bg-surface-card lg:bg-transparent border-t lg:border-0 border-border-subtle px-4 py-3 lg:px-0 lg:py-0 lg:mt-5 flex items-center gap-3 lg:justify-end">
            <Button variant="secondary" className="border-primary-container! text-primary-container!" onClick={() => go(step - 1)} disabled={step === 1 || pending}>
              Back
            </Button>
            {step < 5 ? (
              <Button className="flex-1 sm:flex-none px-6" onClick={next}>
                Next
              </Button>
            ) : (
              <Button className="flex-1 sm:flex-none px-6" onClick={create} loading={pending}>
                Create mentor
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
