"use client";

/**
 * PROTOTYPE ONLY – remove before release
 *
 * The dashed amber box at the bottom of the Startup sidebar. It lets reviewers
 * step through the access states (locked → Onboarding open → everything open →
 * locked again) without a real access change. Real unlocking comes only from the
 * access state AmpliNxt sets on the server (Startup PRD §2.2).
 */
import { useSyncExternalStore } from "react";
import { Icon } from "@/components/ui/Icon";
import { STORAGE_EVENT } from "@/lib/storage";
import { DEMO_CHANGED_EVENT, readDemoLevel, writeDemoLevel, type DemoLevel } from "./startup/demoState";

const STEPS = [
  { note: "Locked screens can be opened for the demo.", button: "Unlock step 1 – Onboarding", icon: "lock_open" },
  { note: "Step 1: Onboarding is open.", button: "Unlock step 2 – All features", icon: "lock_open" },
  { note: "Step 2: all features are open.", button: "Lock again", icon: "lock" },
] as const;

function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(DEMO_CHANGED_EVENT, onChange);
  window.addEventListener(STORAGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(DEMO_CHANGED_EVENT, onChange);
    window.removeEventListener(STORAGE_EVENT, onChange);
  };
}

export function DemoUnlockBox() {
  const level = useSyncExternalStore(subscribe, readDemoLevel, () => 0 as DemoLevel);
  const step = STEPS[level];

  return (
    <div className="m-3 p-3 rounded-lg border border-dashed border-status-warning bg-warning-container/40">
      <p className="text-label-sm uppercase tracking-wider text-status-warning">Prototype only</p>
      <p className="text-body-sm text-on-surface-variant mt-1">{step.note}</p>
      {/* Click moves to the next level (level 2 wraps back to 0). */}
      <button
        type="button"
        onClick={() => writeDemoLevel(((level + 1) % 3) as DemoLevel)}
        className="mt-2 w-full h-9 rounded-lg bg-surface-card border border-status-warning text-status-warning text-label-md flex items-center justify-center gap-1.5 hover:bg-warning-container"
      >
        <Icon name={step.icon} size={18} />
        {step.button}
      </button>
    </div>
  );
}
