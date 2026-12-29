import { Icon } from "@/components/ui/Icon";

/**
 * The result banner at the top of a detail page ("This application is shortlisted.").
 * Shows where the item stands after a decision, in the prototype's colours:
 *   ok = green (check), warn = amber (info), bad = red (cancel).
 * role="status": read politely, never interrupts (it is also there on page load).
 */
const TONES = {
  ok: { box: "bg-green-bg text-green-text", icon: "check_circle" },
  warn: { box: "bg-amber-bg text-amber-text", icon: "info" },
  bad: { box: "bg-error-container text-on-error-container", icon: "cancel" },
} as const;

export type BannerTone = keyof typeof TONES;

export function ResultBanner({ tone, text, sub }: { tone: BannerTone; text: string; sub?: string | null }) {
  const style = TONES[tone];
  return (
    <div role="status" className={`rounded-lg p-4 mb-5 flex items-start gap-3 animate-up ${style.box}`}>
      <Icon name={style.icon} size={20} className="shrink-0 mt-px" />
      <div className="min-w-0">
        <p className="text-body-md">{text}</p>
        {sub && <p className="text-body-sm mt-0.5 break-words">{sub}</p>}
      </div>
    </div>
  );
}
