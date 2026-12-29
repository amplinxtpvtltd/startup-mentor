import { Icon } from "@/components/ui/Icon";
import { DAYS, DOMAINS, EXPERIENCE, isLinkedIn, modelOf, STAGES, to12Hour, type MentorProfile } from "@/lib/mentor/profile";

/** "Anil Mehta" becomes "AM". */
function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0] ?? "").charAt(0) + (parts.length > 1 ? (parts[parts.length - 1] ?? "").charAt(0) : "")).toUpperCase() || "?";
}

const label = (map: Record<string, string>, id: string) => map[id] ?? id;

/** A wrapping row of small tags, or "None added" when empty. */
function Chips({ items, className }: { items: string[]; className: string }) {
  if (items.length === 0) return <li className="text-body-sm text-text-caption">None added</li>;
  return (
    <>
      {items.map((item) => (
        <li key={item} className={`px-3 py-1.5 rounded-lg text-label-md ${className}`}>
          {item}
        </li>
      ))}
    </>
  );
}

/**
 * "View" tab of the Mentor profile (Mentor PRD M-26, screen 26): exactly what startups see.
 * The phone and email are never shown here. Without `onEdit` the profile is read-only.
 */
export function ProfileView({ profile, onEdit }: { profile: MentorProfile; onEdit?: () => void }) {
  const model = modelOf(profile.model);
  const days = DAYS.filter((d) => profile.days.includes(d.id)).map((d) => d.label);
  // Onboarding does not ask for the availability, so a new mentor has none until the Edit tab is saved once.
  const availability =
    profile.hours && days.length && profile.from && profile.to
      ? `Available ${profile.hours} hrs/month · ${days.join(", ")}, ${to12Hour(profile.from)}–${to12Hour(profile.to)} IST`
      : "Availability not set yet";
  // The LinkedIn link opens in a new tab. Only an https linkedin.com link is ever drawn as a link.
  const linkedin = profile.linkedin && isLinkedIn(profile.linkedin) ? profile.linkedin : "";

  return (
    <section id="p-view" role="tabpanel" aria-labelledby="t-view">
      <p className="mb-4 inline-flex items-center gap-2 px-3 py-2 rounded-full bg-surface-container-low text-body-sm text-on-surface-variant">
        <Icon name="visibility" size={18} className="text-primary-container" />
        This is how startups see your profile. Your phone and email are not shown.
      </p>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Main card: header strip, identity, availability, about, domains, skills */}
        <article className="lg:col-span-8 bg-surface-card rounded-xl shadow-sm overflow-hidden">
          <div className="h-20 sm:h-24 bg-linear-to-r from-primary via-primary-container to-secondary" aria-hidden="true" />
          <div className="px-4 sm:px-6 pb-6">
            {/* Only the initials overlap the strip; the name sits below it on white so it stays readable. */}
            <span aria-hidden="true" className="-mt-10 relative w-20 h-20 rounded-xl bg-primary-container text-on-primary ring-4 ring-white shadow-md flex items-center justify-center text-headline-md">
              {initialsOf(profile.fullName)}
            </span>
            <div className="mt-3 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-headline-md text-text-heading">{profile.fullName}</h2>
                    <span className="px-2.5 py-1 rounded-full bg-success-container text-status-success text-label-sm">{model.label}</span>
                  </div>
                  <p className="text-body-md text-on-surface-variant mt-0.5">{[[profile.designation, profile.organisation].filter(Boolean).join(", "), EXPERIENCE[profile.experience] && `${EXPERIENCE[profile.experience]} experience`].filter(Boolean).join(" · ")}</p>
                  <p className="text-body-sm text-text-caption mt-0.5 flex items-center gap-1">
                    <Icon name="location_on" size={16} />
                    <span>{[profile.city, profile.state].filter(Boolean).join(", ")}</span>
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {linkedin && (
                  <a href={linkedin} target="_blank" rel="noopener noreferrer" className="h-10 px-3 rounded-lg bg-surface-container-low text-primary-container text-label-md hover:bg-surface-container-high inline-flex items-center gap-1.5">
                    <Icon name="open_in_new" size={18} />
                    LinkedIn
                  </a>
                )}
                {onEdit && (
                <button type="button" onClick={onEdit} className="h-10 px-4 rounded-lg bg-primary-container text-on-primary text-label-md shadow-sm hover:bg-primary-hover inline-flex items-center gap-1.5">
                  <Icon name="edit" size={18} />
                  Edit profile
                </button>
                )}
              </div>
            </div>

            <p className="mt-5 px-3 py-2.5 rounded-lg bg-surface-container-low text-body-md flex items-start gap-2">
              <Icon name="schedule" size={20} className="text-primary-container shrink-0" />
              <span>{availability}</span>
            </p>

            <h3 className="mt-6 text-label-sm uppercase tracking-wider text-text-caption">About</h3>
            <p className="mt-1.5 text-body-md text-on-surface leading-relaxed whitespace-pre-line">{profile.bio}</p>

            <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <h3 className="text-label-sm uppercase tracking-wider text-text-caption">Skills &amp; areas of help</h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  <Chips items={profile.skills} className="bg-surface-container-low text-on-surface" />
                </ul>
              </div>
              <div>
                <h3 className="text-label-sm uppercase tracking-wider text-text-caption">Innovation domains</h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  <Chips items={[...profile.domains.map((d) => label(DOMAINS, d)), ...profile.otherDomains]} className="bg-surface-container-high text-primary-container" />
                </ul>
              </div>
            </div>
          </div>
        </article>

        {/* Side cards: preferred stages and capacity */}
        <aside className="lg:col-span-4 flex flex-col gap-5">
          <section className="bg-surface-card rounded-xl shadow-sm p-5">
            <h3 className="text-label-sm uppercase tracking-wider text-text-caption flex items-center justify-between">
              Preferred stages <Icon name="rocket_launch" size={20} className="text-primary-container" />
            </h3>
            <ul className="mt-3 flex flex-col gap-2">
              {profile.stages.map((stage) => (
                <li key={stage} className="px-3 py-2.5 rounded-lg bg-surface-container-low flex items-center gap-2 text-label-md text-text-heading">
                  <span className="w-2.5 h-2.5 rounded-full bg-primary-container" />
                  <span>{label(STAGES, stage)}</span>
                </li>
              ))}
              {profile.stages.length === 0 && <li className="text-body-sm text-text-caption">Open to any stage</li>}
            </ul>
          </section>
          <section className="bg-surface-container-low rounded-xl p-5">
            <h3 className="text-label-sm uppercase tracking-wider text-text-caption">Capacity</h3>
            <dl className="mt-3 grid grid-cols-2 gap-3">
              <div className="bg-surface-card rounded-lg p-3">
                <dt className="text-body-sm text-text-caption">Hours per month</dt>
                <dd className="text-headline-sm text-text-heading">{profile.hours ?? "Not set"}</dd>
              </div>
              <div className="bg-surface-card rounded-lg p-3">
                <dt className="text-body-sm text-text-caption">Startups at once</dt>
                <dd className="text-headline-sm text-text-heading">{profile.startups}</dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>
    </section>
  );
}
