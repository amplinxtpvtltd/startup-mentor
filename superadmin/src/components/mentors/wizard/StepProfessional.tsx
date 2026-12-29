"use client";

import { Textarea } from "@/components/ui/Textarea";
import { TextField } from "@/components/ui/TextField";
import { LIMITS } from "@/lib/mentors/rules";
import { Req, StepCard } from "./parts";
import type { StepProps } from "./StepPersonal";

/**
 * Step 2 — Professional details: designation, organisation, years of experience (whole number
 * 0–60) and a short bio (100–600 characters, with a live counter).
 */
export function StepProfessional({ profile, set, errorOf, touch }: StepProps) {
  return (
    <StepCard title="Professional details">
      <div className="grid sm:grid-cols-2 gap-4">
        <TextField
          label={<>Current designation<Req /></>}
          value={profile.designation}
          maxLength={LIMITS.designationMax}
          autoComplete="off"
          onChange={(e) => set({ designation: e.target.value })}
          onBlur={() => touch("designation")}
          error={errorOf("designation")}
        />
        <TextField
          label={<>Organisation<Req /></>}
          value={profile.organisation}
          maxLength={LIMITS.organisationMax}
          autoComplete="off"
          onChange={(e) => set({ organisation: e.target.value })}
          onBlur={() => touch("organisation")}
          error={errorOf("organisation")}
        />
        <TextField
          label={<>Years of experience<Req /></>}
          type="number"
          inputMode="numeric"
          min={0}
          max={LIMITS.experienceMax}
          step={1}
          value={profile.experience}
          autoComplete="off"
          onChange={(e) => set({ experience: e.target.value.slice(0, 3) })}
          onBlur={() => touch("experience")}
          error={errorOf("experience")}
        />
      </div>
      <Textarea
        label={<>Short bio<Req /></>}
        rows={5}
        maxLength={LIMITS.bioMax}
        showCount
        value={profile.bio}
        hint="100 to 600 characters. Startups see this on the mentor's profile."
        onChange={(e) => set({ bio: e.target.value })}
        onBlur={() => touch("bio")}
        error={errorOf("bio")}
      />
    </StepCard>
  );
}
