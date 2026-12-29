"use client";

import type { ReactNode } from "react";
import { MENTOR_DOCS, type AddMentorProfile, type MentorDocKey } from "@/lib/mentors/rules";
import type { SignInMethod } from "@/lib/mentors/model";
import { fileSize } from "./parts";

/**
 * Step 5 — Review & create: one summary card per step with an Edit link back to it, then
 * "How will the mentor sign in?" (Temporary password or Set-password link).
 */
export function StepReview({
  profile,
  photo,
  docs,
  onEdit,
  onMethod,
}: {
  profile: AddMentorProfile;
  photo: File | null;
  docs: Record<MentorDocKey, File | null>;
  onEdit: (step: number) => void;
  onMethod: (method: SignInMethod) => void;
}) {
  const allDomains = [...profile.domains, ...(profile.otherOpen ? profile.otherDomains : [])];
  return (
    <div className="flex flex-col gap-4 animate-up">
      <ReviewCard
        title="Personal details"
        onEdit={() => onEdit(1)}
        lines={[
          ["Name", profile.fullName],
          ["Email (username)", profile.email],
          ["Phone", `${profile.countryCode} ${profile.phone}`],
          ["Location", [profile.city, profile.state].filter(Boolean).join(", ")],
          ["LinkedIn", profile.linkedin],
          ["Photo", photo ? photo.name : "Not added"],
        ]}
      />
      <ReviewCard
        title="Professional details"
        onEdit={() => onEdit(2)}
        lines={[
          ["Designation", profile.designation],
          ["Organisation", profile.organisation],
          ["Experience", profile.experience ? `${profile.experience} years` : ""],
          ["Bio", profile.bio],
        ]}
      />
      <ReviewCard
        title="Expertise"
        onEdit={() => onEdit(3)}
        lines={[
          ["Domains", allDomains.join(", ")],
          ["Skills", profile.skills.join(", ")],
          ["Preferred stages", profile.stages.join(", ")],
        ]}
      />
      <ReviewCard
        title="Signed documents"
        onEdit={() => onEdit(4)}
        lines={MENTOR_DOCS.map((d) => {
          const file = docs[d.key];
          return [d.label, file ? `${file.name} · ${fileSize(file.size)}` : "Missing"] as const;
        })}
      />

      <fieldset className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-5 lg:p-6 flex flex-col gap-2">
        <legend className="text-title text-text-heading mb-1 float-left w-full">How will the mentor sign in?</legend>
        <MethodOption
          checked={profile.method === "password"}
          onSelect={() => onMethod("password")}
          title="Temporary password"
          text="Shown once. The mentor must change it at first login."
        />
        <MethodOption checked={profile.method === "link"} onSelect={() => onMethod("link")} title="Set-password link" text="One-time link. The mentor sets their own password." />
      </fieldset>
    </div>
  );
}

/** One summary card: label / value lines, and "Edit" that opens the step. */
function ReviewCard({ title, onEdit, lines }: { title: string; onEdit: () => void; lines: ReadonlyArray<readonly [string, string]> }) {
  return (
    <section aria-label={title} className="bg-surface-card rounded-xl border border-border-subtle shadow-sm p-5 flex flex-col gap-1">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-title text-text-heading">{title}</h2>
        <button type="button" onClick={onEdit} aria-label={`Edit ${title.toLowerCase()}`} className="min-h-11 px-2 text-label-md text-link hover:underline">
          Edit
        </button>
      </div>
      <dl>
        {lines.map(([label, value]) => (
          <div key={label} className="flex flex-col sm:flex-row sm:gap-3 py-1">
            <dt className="text-body-sm text-text-caption sm:w-40 shrink-0">{label}</dt>
            <dd className="text-body-md text-text-heading break-words min-w-0">{value || "—"}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** One radio card of the sign-in choice. */
function MethodOption({ checked, onSelect, title, text }: { checked: boolean; onSelect: () => void; title: string; text: ReactNode }) {
  return (
    <label className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer ${checked ? "border-primary-container bg-primary-soft" : "border-outline-variant"}`}>
      <input type="radio" name="sign-in-method" checked={checked} onChange={onSelect} className="mt-1 w-4 h-4 accent-primary-container" />
      <span>
        <span className="block text-label-md text-on-surface">{title}</span>
        <span className="block text-body-sm text-on-surface-variant">{text}</span>
      </span>
    </label>
  );
}
