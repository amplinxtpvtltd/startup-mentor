"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { saveOnboardingDraft, type MentorStep3Draft } from "@/lib/mentor/onboarding";
import { DOMAINS, STAGES } from "@/lib/mentor/profile";
import { mentorRoutes } from "@/lib/portal/routes";
import { readStored } from "@/lib/storage";
import { useAutosave } from "@/lib/useAutosave";
import { useMounted } from "@/lib/useMounted";
// The chip look (a hidden tick box inside a label) is shared with the Startup registration's Category step.
import chipStyles from "@/components/startup/register/step3.module.css";
// PROTOTYPE ONLY – remove before release: prefilled values and the browser-kept draft.
import { DEMO_STEP3, onboardingKey } from "@/demo/mentor/onboardingDemo";
import { MentorWizardFrame } from "./MentorWizardFrame";

const saveStep3 = (data: MentorStep3Draft) => saveOnboardingDraft("step3", data);
const TITLE = "Expertise";
const SUBTITLE = "Tell startups where you can help. We use this to suggest you to the right teams.";

const MIN_SKILLS = 3;
const MAX_SKILLS = 15;
const MAX_SKILL_LEN = 40;
const MAX_OTHER = 5;
const MAX_OTHER_LEN = 60;

/** Quick-add skill suggestions (examples from PRD M-11 plus common asks). */
const SUGGESTED_SKILLS = ["Go-to-market", "Fundraising", "BIM", "Site safety", "Pilot projects", "Pricing", "Operations", "Hiring"];

/** Trims, collapses spaces and cuts to a length. */
const tidy = (text: string, max: number) => text.replace(/\s+/g, " ").trim().slice(0, max);

type Errors = { domains?: boolean; other?: boolean; skills?: boolean };

/** Step 3 of the Mentor onboarding: Expertise (Mentor PRD M-11). */
export function Step3Form({ serverDraft, demoErrors }: { serverDraft: MentorStep3Draft | null; demoErrors: boolean }) {
  const mounted = useMounted();
  if (!mounted) {
    return (
      <MentorWizardFrame step={3} title={TITLE} mobileTitle={TITLE} subtitle={SUBTITLE} saving={false} savedAt={null} backHref={mentorRoutes.onboardingStep(2)}>
        <div className="h-96" aria-hidden="true" />
      </MentorWizardFrame>
    );
  }
  return <Step3Editor serverDraft={serverDraft} demoErrors={demoErrors} />;
}

/** A selectable chip: a hidden tick box inside a label. Ticked = navy with a check mark. */
function Chip({ name, id, label, checked, onChange }: { name: string; id: string; label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className={`${chipStyles.chip} cursor-pointer select-none h-10 px-3.5 rounded-full text-label-md inline-flex items-center gap-1.5 transition-colors`}>
      <input type="checkbox" name={name} value={id} checked={checked} onChange={(e) => onChange(e.target.checked)} className="sr-only" />
      <span className={chipStyles.chipAdd}>
        <Icon name="add" size={18} />
      </span>
      <span className={chipStyles.chipCheck}>
        <Icon name="check" size={18} />
      </span>
      <span>{label}</span>
    </label>
  );
}

function Step3Editor({ serverDraft, demoErrors }: { serverDraft: MentorStep3Draft | null; demoErrors: boolean }) {
  const router = useRouter();
  const [form, setForm] = useState<MentorStep3Draft>(() => {
    const start = readStored<MentorStep3Draft | null>(onboardingKey("step3"), null) ?? serverDraft ?? DEMO_STEP3;
    // PROTOTYPE ONLY – remove before release: ?demo=errors shows screen 11a (no domain, one skill).
    return demoErrors ? { ...start, domains: [], skills: ["Pricing"] } : start;
  });
  const [errors, setErrors] = useState<Errors>(() => (demoErrors ? { domains: true, skills: true } : {}));
  const [skillText, setSkillText] = useState("");
  const [otherText, setOtherText] = useState("");
  const [otherMessage, setOtherMessage] = useState("Add at least 1 other domain.");
  const [skillsMessage, setSkillsMessage] = useState(demoErrors ? "Add at least 3 skills (1 of 3 added)." : "Add at least 3 skills.");
  const { saving, savedAt } = useAutosave(saveStep3, form);
  const skillInput = useRef<HTMLInputElement>(null);
  const otherInput = useRef<HTMLInputElement>(null);

  const otherOn = form.domains.includes("other");
  const listedDomains = form.domains.filter((d) => d !== "other");
  // "Other" itself is not counted; each custom domain added under it is.
  const domainCount = listedDomains.length + (otherOn ? form.otherDomains.length : 0);
  const errorCount = Object.values(errors).filter(Boolean).length;

  const clear = (key: keyof Errors) => setErrors((current) => ({ ...current, [key]: false }));

  function toggleDomain(id: string, on: boolean) {
    const domains = on ? [...form.domains, id] : form.domains.filter((d) => d !== id);
    setForm({ ...form, domains });
    if (domains.length) clear("domains");
    if (id === "other") {
      if (on) requestAnimationFrame(() => otherInput.current?.focus());
      else clear("other"); // unticking hides the box and clears its error; the added domains are kept in case Other is ticked again
    }
  }

  function toggleStage(id: string, on: boolean) {
    setForm({ ...form, stages: on ? [...form.stages, id] : form.stages.filter((s) => s !== id) });
  }

  /** Adds a skill (max 40 characters, max 15 skills, no duplicates). Returns the new list. */
  function withSkill(list: string[], raw: string): string[] {
    const skill = tidy(raw, MAX_SKILL_LEN);
    if (!skill || list.some((s) => s.toLowerCase() === skill.toLowerCase())) return list;
    if (list.length >= MAX_SKILLS) {
      setSkillsMessage(`You can add up to ${MAX_SKILLS} skills.`);
      setErrors((current) => ({ ...current, skills: true }));
      return list;
    }
    return [...list, skill];
  }

  function changeSkills(skills: string[]) {
    setForm((current) => ({ ...current, skills }));
    if (errors.skills && skills.length >= MIN_SKILLS) clear("skills");
  }

  const addSkill = (raw: string) => changeSkills(withSkill(form.skills, raw));

  /** Adds the typed "other" domain (max 60 characters, max 5, no duplicates, not a name already in the list). Returns the new list, or null when nothing was added. */
  function withOther(list: string[], raw: string): string[] | null {
    const domain = tidy(raw, MAX_OTHER_LEN);
    if (!domain) {
      otherInput.current?.focus();
      return null;
    }
    const lower = domain.toLowerCase();
    const listed = Object.values(DOMAINS).some((label) => label.toLowerCase() === lower);
    const duplicate = list.some((x) => x.toLowerCase() === lower);
    if (listed || duplicate) {
      setOtherMessage(listed ? "This domain is already in the list above. Tick its chip instead." : "You have already added this domain.");
      setErrors((current) => ({ ...current, other: true }));
      return null;
    }
    return list.length >= MAX_OTHER ? null : [...list, domain];
  }

  function addOther() {
    const next = withOther(form.otherDomains, otherText);
    if (!next) return;
    setForm({ ...form, otherDomains: next });
    setOtherText("");
    clear("other");
    requestAnimationFrame(() => otherInput.current?.focus());
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Keep a half-typed other domain and a half-typed skill: they count.
    let otherDomains = form.otherDomains;
    if (otherOn && otherText.trim()) otherDomains = withOther(otherDomains, otherText) ?? otherDomains;
    const skills = skillText.trim() ? withSkill(form.skills, skillText) : form.skills;
    if (skillText.trim()) setSkillText("");
    if (otherOn && otherText.trim()) setOtherText("");
    setForm({ ...form, otherDomains, skills });

    const found: Errors = {
      domains: form.domains.length === 0,
      other: otherOn && otherDomains.length === 0, // Other ticked: at least 1 custom domain
      skills: skills.length < MIN_SKILLS,
    };
    if (found.other) setOtherMessage("Add at least 1 other domain.");
    if (found.skills) setSkillsMessage(skills.length ? `Add at least 3 skills (${skills.length} of 3 added).` : "Add at least 3 skills.");
    setErrors(found);
    if (!Object.values(found).some(Boolean)) {
      router.push(mentorRoutes.onboardingStep(5));
      return;
    }
    requestAnimationFrame(() => {
      const first = found.domains ? document.querySelector<HTMLElement>('input[name="domains"]') : found.other ? otherInput.current : skillInput.current;
      first?.focus();
      first?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  return (
    <MentorWizardFrame step={3} title={TITLE} mobileTitle={TITLE} subtitle={SUBTITLE} saving={saving} savedAt={savedAt} errorCount={errorCount} backHref={mentorRoutes.onboardingStep(2)}>
      <form id="step-form" onSubmit={handleSubmit} noValidate className="space-y-6">
        {/* 1. Innovation domains (multi-select chips, at least 1) */}
        <fieldset id="domains" aria-invalid={errors.domains ? true : undefined} className={`-mx-2 px-2 py-2 ${errors.domains ? "bg-error-container/25 rounded-xl" : ""}`} aria-describedby="domains-hint domains-error">
          <div className="flex items-baseline justify-between gap-3 mb-1">
            <legend className="text-label-md text-on-surface">
              Innovation domains <span className="text-status-error" aria-hidden="true">*</span>
            </legend>
            <span className="text-body-sm text-primary-container font-semibold" aria-live="polite">{domainCount ? `${domainCount} selected` : ""}</span>
          </div>
          <p id="domains-hint" className="text-body-sm text-text-caption mb-3">Select all that apply.</p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(DOMAINS).map(([id, label]) => (
              <Chip key={id} name="domains" id={id} label={label} checked={form.domains.includes(id)} onChange={(on) => toggleDomain(id, on)} />
            ))}
            {/* "Other" chip always last: ticking it opens a text box for the mentor's own domain */}
            <Chip name="domains" id="other" label="Other" checked={otherOn} onChange={(on) => toggleDomain("other", on)} />
          </div>
          {errors.domains && (
            <p id="domains-error" className="text-body-sm text-status-error mt-2 flex items-center gap-1">
              <Icon name="error" size={15} filled />
              Choose at least 1 domain.
            </p>
          )}
          {otherOn && (
            <div className="mt-3 max-w-md">
              <label htmlFor="other-domain" className="block text-body-sm text-text-caption mb-1.5">
                Add your own domains
              </label>
              <div className="flex items-center gap-2">
                <input
                  ref={otherInput}
                  id="other-domain"
                  type="text"
                  maxLength={60}
                  autoComplete="off"
                  enterKeyHint="done"
                  disabled={form.otherDomains.length >= MAX_OTHER}
                  aria-invalid={errors.other ? true : undefined}
                  aria-describedby="other-domain-error"
                  placeholder={form.otherDomains.length >= MAX_OTHER ? "Maximum 5 domains added" : "Write your domain, e.g. Waterproofing tech"}
                  value={otherText}
                  onChange={(e) => {
                    setOtherText(e.target.value);
                    if (errors.other) clear("other");
                  }}
                  onKeyDown={(event) => {
                    // Enter adds the domain instead of submitting the form.
                    if (event.key === "Enter") {
                      event.preventDefault();
                      addOther();
                    }
                  }}
                  className="flex-1 min-w-0 h-12 sm:h-[42px] px-4 sm:px-3.5 rounded-xl sm:rounded-lg bg-white border border-border-subtle shadow-sm text-body-md text-text-heading placeholder:text-text-caption/70 outline-hidden focus:border-primary-container focus:ring-1 focus:ring-primary-container aria-[invalid=true]:border-status-error aria-[invalid=true]:ring-1 aria-[invalid=true]:ring-status-error disabled:opacity-60"
                />
                <button type="button" onClick={addOther} disabled={form.otherDomains.length >= MAX_OTHER} className="h-12 sm:h-[42px] px-4 rounded-xl sm:rounded-lg bg-surface-container-low hover:bg-surface-container-high text-label-md text-primary-container inline-flex items-center gap-1 shrink-0 disabled:opacity-50 disabled:cursor-not-allowed">
                  <Icon name="add" size={18} />
                  Add
                </button>
              </div>
              {errors.other && (
                <p id="other-domain-error" className="text-body-sm text-status-error mt-1.5 flex items-center gap-1">
                  <Icon name="error" size={15} filled />
                  <span>{otherMessage}</span>
                </p>
              )}
              {form.otherDomains.length > 0 && (
                <ul className="flex flex-wrap gap-2 mt-3" aria-label="Your other domains">
                  {form.otherDomains.map((domain) => (
                    <li key={domain} className="inline-flex items-center gap-1 h-10 pl-3.5 pr-1.5 rounded-full bg-primary-container text-on-primary text-label-md">
                      <span>{domain}</span>
                      <button
                        type="button"
                        aria-label={`Remove ${domain}`}
                        onClick={() => {
                          setForm({ ...form, otherDomains: form.otherDomains.filter((d) => d !== domain) });
                          otherInput.current?.focus();
                        }}
                        className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/20"
                      >
                        <Icon name="close" size={16} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </fieldset>

        <div className="h-px bg-border-subtle" aria-hidden="true" />

        {/* 2. Skills / areas of help (tag input, at least 3) */}
        <div id="skills" aria-invalid={errors.skills ? true : undefined} className={`-mx-2 px-2 py-2 ${errors.skills ? "bg-error-container/25 rounded-xl" : ""}`}>
          <div className="flex items-baseline justify-between gap-3 mb-1">
            <label htmlFor="skill-input" className="text-label-md text-on-surface">
              Skills / areas of help <span className="text-status-error" aria-hidden="true">*</span>
            </label>
            <span className={`text-body-sm ${form.skills.length >= MIN_SKILLS ? "text-secondary font-semibold" : "text-text-caption"}`} aria-live="polite">{`${form.skills.length} ${form.skills.length === 1 ? "skill" : "skills"} added`}</span>
          </div>
          <p id="skills-hint" className="text-body-sm text-text-caption mb-3">Type a skill and press Enter. Add at least 3.</p>
          {/* Tags + text input share one box; clicking the box focuses the input */}
          <div
            aria-invalid={errors.skills ? true : undefined}
            onClick={(event) => {
              if (event.target === event.currentTarget) skillInput.current?.focus();
            }}
            className="min-h-[48px] p-2 flex flex-wrap items-center gap-2 cursor-text border border-border-subtle bg-white rounded-xl sm:rounded-lg shadow-[0_1px_2px_rgba(0,0,0,0.05)] transition focus-within:border-primary-container focus-within:shadow-[0_0_0_1px_#0d468d] aria-[invalid=true]:border-status-error aria-[invalid=true]:shadow-[0_0_0_1px_#DC2626] aria-[invalid=true]:bg-error-container/20"
          >
            <ul className="contents" aria-label="Added skills">
              {form.skills.map((skill) => (
                <li key={skill} className="inline-flex items-center gap-1 pl-3 pr-1 h-8 rounded-md bg-surface-container-high text-primary text-label-md">
                  <span>{skill}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${skill}`}
                    onClick={() => {
                      changeSkills(form.skills.filter((s) => s !== skill));
                      skillInput.current?.focus();
                    }}
                    className="w-6 h-6 rounded flex items-center justify-center text-text-caption hover:text-status-error hover:bg-white/60"
                  >
                    <Icon name="close" size={16} />
                  </button>
                </li>
              ))}
            </ul>
            <input
              ref={skillInput}
              id="skill-input"
              type="text"
              maxLength={40}
              autoComplete="off"
              enterKeyHint="done"
              placeholder="e.g. Fundraising"
              aria-describedby="skills-hint skills-error"
              value={skillText}
              onChange={(e) => setSkillText(e.target.value)}
              onKeyDown={(event) => {
                // Enter or comma adds the typed skill; Backspace in an empty input removes the last tag.
                if (event.key === "Enter" || event.key === ",") {
                  event.preventDefault();
                  addSkill(skillText);
                  setSkillText("");
                } else if (event.key === "Backspace" && skillText === "" && form.skills.length) {
                  changeSkills(form.skills.slice(0, -1));
                }
              }}
              onPaste={(event) => {
                // Pasting "A, B, C" adds each part as a tag.
                const text = event.clipboardData.getData("text");
                if (!text.includes(",")) return;
                event.preventDefault();
                changeSkills(text.split(",").reduce((list, part) => withSkill(list, part), form.skills));
              }}
              onBlur={() => {
                // Leaving the input keeps what was typed as a tag, so nothing is lost.
                if (skillText.trim()) {
                  addSkill(skillText);
                  setSkillText("");
                }
              }}
              className="flex-1 min-w-[160px] h-8 px-1 bg-transparent text-body-md text-on-surface placeholder:text-text-caption/70 outline-hidden"
            />
          </div>
          {errors.skills && (
            <p id="skills-error" className="text-body-sm text-status-error mt-2 flex items-center gap-1">
              <Icon name="error" size={15} filled />
              <span>{skillsMessage}</span>
            </p>
          )}
          {/* Suggestions: one tap adds the skill; a suggestion hides once added */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-body-sm text-text-caption mr-1">Suggestions:</span>
            <div className="contents">
              {SUGGESTED_SKILLS.filter((s) => !form.skills.some((x) => x.toLowerCase() === s.toLowerCase())).map((s) => (
                <button key={s} type="button" onClick={() => addSkill(s)} className="h-7 px-2.5 rounded-md bg-surface-container-low hover:bg-surface-container-high text-body-sm text-on-surface-variant inline-flex items-center gap-0.5">
                  <Icon name="add" size={14} />
                  <span>{s}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="h-px bg-border-subtle" aria-hidden="true" />

        {/* 3. Preferred startup stages (multi-select chips, optional) */}
        <fieldset aria-describedby="stages-hint">
          <legend className="text-label-md text-on-surface mb-1">Preferred startup stages</legend>
          <p id="stages-hint" className="text-body-sm text-text-caption mb-3">Optional. Select all that apply.</p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(STAGES).map(([id, label]) => (
              <Chip key={id} name="stages" id={id} label={label} checked={form.stages.includes(id)} onChange={(on) => toggleStage(id, on)} />
            ))}
          </div>
        </fieldset>
      </form>
    </MentorWizardFrame>
  );
}
