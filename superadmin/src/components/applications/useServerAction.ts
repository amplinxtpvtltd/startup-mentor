"use client";

import { useState, useTransition } from "react";
import { useToast } from "@/components/ui/Toast";
import { GENERIC_ERROR, type ActionResult } from "@/lib/backend";

/**
 * Runs one server action from a button or form and tracks what the person sees:
 *  - `pending` while the server works (buttons show a spinner and block double clicks);
 *  - on success: a toast, then `onSuccess` (close the pop-up). The server action already
 *    refreshed the page data (`revalidatePath`), so the screen shows the saved state;
 *  - on failure: the server's short message in `error`, and per-field messages in
 *    `fieldErrors`. Nothing is ever shown as saved when it was not.
 */
export function useServerAction() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const { showToast } = useToast();

  function run(action: () => Promise<ActionResult<unknown>>, options: { success: string; onSuccess?: () => void }) {
    setError(null);
    setFieldErrors({});
    startTransition(async () => {
      try {
        const result = await action();
        if (result.ok) {
          showToast(options.success);
          options.onSuccess?.();
        } else {
          setError(result.message);
          setFieldErrors(result.fieldErrors ?? {});
        }
      } catch {
        // Network down or the server did not answer: the action did not run.
        setError(GENERIC_ERROR);
      }
    });
  }

  /** Clears old messages (e.g. when a pop-up opens again). */
  function reset() {
    setError(null);
    setFieldErrors({});
  }

  return { pending, error, fieldErrors, run, reset };
}
