"use client";

import { useId } from "react";
import { LIMITS, STARTUP_STAGES, SUGGESTED_SKILLS } from "@/lib/mentors/rules";
import { AddInput, Chip, GroupError, Req, StepCard, Tag } from "./parts";
import type { StepProps } from "./StepPersonal";

/**
 * Step 3 — Expertise (Mentor PRD M-11):
 *  - Innovation domains: chips from the admin-managed list + "Other" (opens a box to add up to 5
 *    own domains, ≤ 60 characters, no duplicates or names already in the list). At least 1 domain.
 *  - Skills: tags (Enter, comma or Add; or tap a suggestion), 3 to 15, ≤ 40 characters, no duplicates.
 *  - Preferred startup stages: optional chips.
 * The half-typed texts live in the wizard, so Next can add them before checking (PRD).
 */
export function StepExpertise({
  profile,
  set,
  errorOf,
  touch,
  domains,
  otherText,
  setOtherText,
  addOther,
  skillText,
  setSkillText,
  addSkill,
}: StepProps & {
  domains: readonly string[];
  otherText: string;
  setOtherText: (v: string) => void;
  addOther: () => void;
  skillText: string;
  setSkillText: (v: string) => void;
  addSkill: (value?: string) => void;
}) {
  const baseId = useId();
  const domainsError = errorOf("domains");
  const skillsError = errorOf("skills");

  /** Adds or removes a value in a chip list. */
  const toggle = (list: string[], value: string) => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  const selectedCount = profile.domains.length + (profile.otherOpen ? profile.otherDomains.length : 0);

  return (
    <StepCard title="Expertise">
      <fieldset className="flex flex-col gap-2" aria-describedby={domainsError ? `${baseId}-domains` : undefined}>
        <legend className="text-label-md text-on-surface">
          Innovation domains<Req />
        </legend>
        <p className="text-body-sm text-on-surface-variant">Select all that apply. {selectedCount > 0 ? `${selectedCount} selected.` : ""}</p>
        <div className="flex flex-wrap gap-2">
          {domains.map((d) => (
            <Chip
              key={d}
              label={d}
              pressed={profile.domains.includes(d)}
              onToggle={() => {
                set({ domains: toggle(profile.domains, d) });
                touch("domains");
              }}
            />
          ))}
          <Chip
            label="Other"
            pressed={profile.otherOpen}
            onToggle={() => {
              set({ otherOpen: !profile.otherOpen });
              touch("domains");
            }}
          />
        </div>
        {profile.otherOpen && (
          <div className="flex flex-col gap-2 mt-1">
            <label htmlFor={`${baseId}-other`} className="text-body-sm text-on-surface-variant">
              Add other domains (up to {LIMITS.otherDomainsMax})
            </label>
            <AddInput id={`${baseId}-other`} value={otherText} onChange={setOtherText} onAdd={addOther} maxLength={LIMITS.otherDomainMax} />
            {profile.otherDomains.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {profile.otherDomains.map((d) => (
                  <Tag key={d} label={d} onRemove={() => set({ otherDomains: profile.otherDomains.filter((x) => x !== d) })} />
                ))}
              </div>
            )}
          </div>
        )}
        <GroupError id={`${baseId}-domains`} text={domainsError} />
      </fieldset>

      <div className="flex flex-col gap-2">
        <label htmlFor={`${baseId}-skill`} className="text-label-md text-on-surface">
          Skills / areas of help<Req />
        </label>
        <p id={`${baseId}-skill-help`} className="text-body-sm text-on-surface-variant">
          Add at least 3. Press Enter or tap Add.
        </p>
        <AddInput
          id={`${baseId}-skill`}
          value={skillText}
          onChange={setSkillText}
          onAdd={() => addSkill()}
          maxLength={LIMITS.skillMax}
          commaAdds
          invalid={!!skillsError}
          describedBy={`${baseId}-skill-help${skillsError ? ` ${baseId}-skills` : ""}`}
        />
        {profile.skills.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {profile.skills.map((s) => (
              <Tag
                key={s}
                label={s}
                onRemove={() => {
                  set({ skills: profile.skills.filter((x) => x !== s) });
                  touch("skills");
                }}
              />
            ))}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {SUGGESTED_SKILLS.filter((s) => !profile.skills.some((x) => x.toLowerCase() === s.toLowerCase())).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => addSkill(s)}
              aria-label={`Add skill ${s}`}
              className="min-h-11 px-3.5 rounded-full border border-outline-variant bg-surface-card text-label-md text-on-surface hover:border-primary-container"
            >
              + {s}
            </button>
          ))}
        </div>
        <GroupError id={`${baseId}-skills`} text={skillsError} />
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-label-md text-on-surface">Preferred startup stages (optional)</legend>
        <div className="flex flex-wrap gap-2 mt-2">
          {STARTUP_STAGES.map((s) => (
            <Chip key={s} label={s} pressed={profile.stages.includes(s)} onToggle={() => set({ stages: toggle(profile.stages, s) })} />
          ))}
        </div>
      </fieldset>
    </StepCard>
  );
}
