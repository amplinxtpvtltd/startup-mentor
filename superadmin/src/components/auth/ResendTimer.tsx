"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { formatCountdown } from "@/lib/format";
import { OTP_RESEND_SECONDS } from "@/lib/validation";

/**
 * "Resend code in 0:30" countdown that turns into a "Resend code" button.
 *
 * The wait stops people from pressing Resend again and again (and cuts the cost
 * of SMS / WhatsApp). The server also rate-limits resends, so this wait is only
 * a courtesy in the screen, not the real protection.
 *
 * `onResend` should ask the server for a new code. The countdown then starts again.
 * `disabled` stops the countdown from offering Resend (e.g. after the account is locked).
 */
export function ResendTimer({
  onResend,
  disabled = false,
}: {
  onResend: () => void | Promise<void>;
  disabled?: boolean;
}) {
  const [secondsLeft, setSecondsLeft] = useState(OTP_RESEND_SECONDS);

  // Count down one second at a time. The effect restarts each time a new wait begins.
  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((current) => current - 1), 1000);
    return () => clearTimeout(timer); // clean up so a closed screen never keeps a timer running
  }, [secondsLeft]);

  async function handleResend() {
    await onResend();
    setSecondsLeft(OTP_RESEND_SECONDS);
  }

  if (disabled) return null;

  return (
    <div className="flex items-center gap-1.5 text-text-caption" aria-live="polite">
      <Icon name="schedule" size={16} />
      {secondsLeft > 0 ? (
        <span>
          Resend code in <strong className="text-text-heading font-semibold">{formatCountdown(secondsLeft)}</strong>
        </span>
      ) : (
        <button
          type="button"
          onClick={handleResend}
          className="text-label-md text-primary-container hover:text-primary hover:underline"
        >
          Resend code
        </button>
      )}
    </div>
  );
}
