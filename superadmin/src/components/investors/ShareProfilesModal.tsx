"use client";

/**
 * Share startup profiles pop-up (Screen 23b; prototype `investor-connect.html` #dlg-share).
 *
 * Investor drop-down ("Name · Firm") · tick-list of startups that opted in (none ticked at first) ·
 * "Only what each startup chose to share is sent." · "Share profiles" (off until one startup is ticked).
 * The server shares only opted-in startups, through the contact-free profile view (PRD §3, §9).
 */
import { useState, useTransition, type FormEvent } from "react";
import { shareStartupProfilesAction } from "@/app/(panel)/investor-connect/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import type { Investor } from "@/lib/investors";

export function ShareProfilesModal({
  open,
  onClose,
  investors,
  startups,
  onShared,
}: {
  open: boolean;
  onClose: () => void;
  investors: Investor[];
  startups: { id: string; name: string }[];
  /** Called after the server shared the profiles. */
  onShared: (count: number, investorName: string, emailed: boolean) => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title="Share startup profiles">
      <ShareForm onClose={onClose} investors={investors} startups={startups} onShared={onShared} />
    </Modal>
  );
}

function ShareForm({
  onClose,
  investors,
  startups,
  onShared,
}: {
  onClose: () => void;
  investors: Investor[];
  startups: { id: string; name: string }[];
  onShared: (count: number, investorName: string, emailed: boolean) => void;
}) {
  // First investor chosen by default, as in the prototype's drop-down.
  const [investorId, setInvestorId] = useState(investors[0]?.id ?? "");
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  /** Ticks or unticks one startup. */
  function toggle(id: string, on: boolean) {
    setPicked((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (picked.size === 0 || !investorId) return;
    setError(null);
    // Keep the list order of the page, not the tick order.
    const ids = startups.filter((s) => picked.has(s.id)).map((s) => s.id);
    const investorName = investors.find((i) => i.id === investorId)?.fullName ?? "the investor";
    startTransition(async () => {
      const result = await shareStartupProfilesAction(investorId, ids);
      if (result.ok) onShared(result.data.count, investorName, result.data.emailed);
      else setError(result.message);
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {error && (
        <Alert tone="error" className="mb-0">
          {error}
        </Alert>
      )}
      <Select
        label="Investor"
        name="investor"
        options={investors.map((i) => ({ value: i.id, label: `${i.fullName} · ${i.firm}` }))}
        value={investorId}
        onChange={(e) => setInvestorId(e.target.value)}
      />
      <fieldset className="flex flex-col gap-1">
        <legend className="text-label-md text-on-surface mb-1">Startups that opted in</legend>
        <div className="flex flex-col max-h-72 overflow-y-auto">
          {startups.map((s) => (
            <label key={s.id} className="flex items-center gap-3 min-h-11 cursor-pointer">
              <input
                type="checkbox"
                checked={picked.has(s.id)}
                onChange={(e) => toggle(s.id, e.target.checked)}
                className="w-5 h-5 rounded border-outline accent-primary-container"
              />
              <span className="text-body-md text-on-surface">{s.name}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <p className="text-body-sm text-on-surface-variant">Only what each startup chose to share is sent.</p>
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3 pt-1 sm:pt-4 sm:border-t sm:border-border-subtle">
        <Button variant="secondary" onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" loading={pending} disabled={picked.size === 0 || !investorId}>
          Share profiles
        </Button>
      </div>
    </form>
  );
}
