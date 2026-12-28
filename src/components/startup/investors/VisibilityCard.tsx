"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { SHARE_ITEMS, saveInvestorPrefs, type InvestorPrefs, type ShareKey } from "@/lib/startup/investors";

/**
 * "Investor visibility" card (Startup PRD S-16): an on/off switch for whether
 * investors in the AmpliNxt network can see the startup, and four tick boxes for what they see.
 *
 * Edits stay in a draft until "Save preferences" (the button is off while nothing changed).
 * While visibility is off the tick boxes are disabled and a note explains why.
 *
 * `saved` is what the server has. `draft` is null until the person changes something.
 */
export function VisibilityCard({ saved }: { saved: InvestorPrefs }) {
  const { showToast } = useToast();
  const router = useRouter();
  const labelId = useId();
  const [draft, setDraft] = useState<InvestorPrefs | null>(null);
  const [saving, setSaving] = useState(false);

  const current = draft ?? saved;
  const dirty = draft !== null && JSON.stringify(draft) !== JSON.stringify(saved);
  const on = current.visible;
  const shared = SHARE_ITEMS.filter((item) => current.share[item.key]).length;

  function toggleVisible() {
    setDraft({ ...current, visible: !current.visible });
  }
  function toggleShare(key: ShareKey, checked: boolean) {
    setDraft({ ...current, share: { ...current.share, [key]: checked } });
  }

  /** Saves the draft on the server, then reloads the page data so `saved` shows the new choices. */
  async function handleSave() {
    if (!draft) return;
    setSaving(true);
    try {
      await saveInvestorPrefs(draft);
      setDraft(null); // the saved values now match
      showToast("Preferences saved");
      router.refresh();
    } catch {
      // Keep the draft so nothing typed is lost; the person can try again.
      showToast("Could not save preferences. Please try again.", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="relative bg-surface-card rounded-xl border border-border-subtle shadow-sm p-5 sm:p-6 overflow-hidden" aria-labelledby="vis-h">
      <span aria-hidden="true" className="absolute top-0 inset-x-0 h-1 bg-linear-to-r from-gradient-start to-gradient-end" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-lg bg-surface-container-low text-primary-container flex items-center justify-center">
            <Icon name="visibility" size={24} />
          </span>
          <h2 id="vis-h" className="text-title sm:text-headline-sm text-text-heading">
            Investor visibility
          </h2>
        </div>
        {/* The badge shows what is SAVED, not the unsaved draft. */}
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-label-sm ${saved.visible ? "bg-status-success/10 text-status-success" : "bg-surface-container text-on-surface-variant"}`}>
          <Icon name={saved.visible ? "verified" : "visibility_off"} size={14} />
          {saved.visible ? "Visible to investors" : "Hidden from investors"}
        </span>
      </div>

      {/* Switch */}
      <div className="mt-4 p-4 rounded-lg bg-surface-container-low flex items-start sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <p id={labelId} className="text-title text-text-heading">
            Make my startup visible to investors
          </p>
          <p className="text-body-sm text-text-caption mt-0.5">Only investors in the AmpliNxt network can see your profile.</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-labelledby={labelId}
          onClick={toggleVisible}
          className={`relative inline-flex h-7 w-12 shrink-0 rounded-full transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-primary-container/40 ${on ? "bg-status-success" : "bg-outline-variant"}`}
        >
          <span aria-hidden="true" className="absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform" style={{ transform: on ? "translateX(20px)" : "none" }} />
        </button>
      </div>
      {!on && (
        <p className="mt-3 p-3 rounded-lg bg-warning-container/60 text-body-sm text-on-surface-variant flex items-start gap-2">
          <Icon name="info" size={18} className="text-status-warning shrink-0" />
          Investors can&apos;t see your startup while this is off, and no new intro requests will come in.
        </p>
      )}

      {/* What to share */}
      <fieldset className="mt-5">
        <legend className="text-title text-text-heading">What to share</legend>
        <p className="text-body-sm text-text-caption mt-0.5 mb-3">Investors see only what you tick here.</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {SHARE_ITEMS.map((item) => (
            <label
              key={item.key}
              className={`flex items-start gap-3 p-4 rounded-lg border bg-surface-card cursor-pointer hover:bg-surface-container-low/50 has-focus-visible:shadow-[0_0_0_3px_rgba(13,70,141,0.3)] has-disabled:opacity-55 has-disabled:cursor-not-allowed ${
                current.share[item.key] ? "border-primary-container bg-surface-container-low" : "border-border-subtle"
              }`}
            >
              <input
                type="checkbox"
                checked={current.share[item.key]}
                disabled={!on}
                onChange={(event) => toggleShare(item.key, event.target.checked)}
                className="mt-0.5 w-[18px] h-[18px] rounded cursor-pointer accent-primary-container shrink-0"
              />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <Icon name={item.icon} size={18} className="text-primary-container" />
                  <span className="text-label-md text-text-heading">{item.label}</span>
                </span>
                <span className="block text-body-sm text-text-caption mt-1">{item.note}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-5 pt-4 border-t border-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-body-sm text-text-caption" aria-live="polite">
          {dirty ? "You have unsaved changes." : saved.visible ? `Sharing ${shared} of ${SHARE_ITEMS.length} items.` : "Your startup is hidden from investors."}
        </p>
        <button
          type="button"
          onClick={handleSave}
          disabled={!dirty || saving}
          className="h-11 px-6 rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary text-label-md flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Icon name="save" size={18} />
          Save preferences
        </button>
      </div>
    </section>
  );
}
