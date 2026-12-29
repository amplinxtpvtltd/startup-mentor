/**
 * Loading skeletons for the sign-in pages, used by their `loading.tsx` files while the
 * server prepares the page (e.g. checking a reset or invitation link).
 * Each shape copies the `data-skeleton` block of its prototype file, so the card does
 * not jump when the real content arrives. Decoration only: `SkeletonPage` tells screen
 * readers "Loading".
 */
import { Sk, SkeletonPage } from "@/components/ui/Skeleton";
import { AuthShell } from "./AuthShell";

/** Which prototype skeleton to draw. */
export type AuthSkeletonKind = "login" | "otp" | "forgot" | "reset" | "invite";

/** One "label + input" pair of grey blocks. `label` is the width class of the label line. */
function FieldSk({ label }: { label: string }) {
  return (
    <div className="flex flex-col gap-2">
      <Sk className={`h-4 ${label}`} />
      <Sk className="h-12 w-full" />
    </div>
  );
}

export function AuthSkeleton({ kind }: { kind: AuthSkeletonKind }) {
  return (
    <AuthShell>
      <SkeletonPage>
        <div className="flex flex-col gap-5">
          {/* login.html: title, text, Email, Password, "Forgot password?", button, footnote. */}
          {kind === "login" && (
            <>
              <Sk className="h-7 w-48" />
              <Sk className="h-4 w-64 max-w-full" />
              <FieldSk label="w-14" />
              <FieldSk label="w-20" />
              <Sk className="h-3 w-28 self-end" />
              <Sk className="h-12 w-full" />
              <Sk className="h-3 w-56 max-w-full self-center" />
            </>
          )}
          {/* login-otp.html: title, text, 6 boxes, button, link. */}
          {kind === "otp" && (
            <>
              <Sk className="h-7 w-44" />
              <Sk className="h-4 w-72 max-w-full" />
              <div className="grid grid-cols-6 gap-2">
                {Array.from({ length: 6 }, (_, i) => (
                  <Sk key={i} className="h-12" />
                ))}
              </div>
              <Sk className="h-12 w-full" />
              <Sk className="h-3 w-24 self-center" />
            </>
          )}
          {/* forgot-password.html: title, two text lines, Email, button, link. */}
          {kind === "forgot" && (
            <>
              <Sk className="h-7 w-48" />
              <div className="flex flex-col gap-2">
                <Sk className="h-4 w-full" />
                <Sk className="h-4 w-2/3" />
              </div>
              <FieldSk label="w-14" />
              <Sk className="h-12 w-full" />
              <Sk className="h-3 w-24 self-center" />
            </>
          )}
          {/* reset-password.html: title, two password fields, button. */}
          {kind === "reset" && (
            <>
              <Sk className="h-7 w-52" />
              <FieldSk label="w-28" />
              <FieldSk label="w-40" />
              <Sk className="h-12 w-full" />
            </>
          )}
          {/* accept-invite.html: welcome title, invitation text, three fields, button. */}
          {kind === "invite" && (
            <>
              <Sk className="h-7 w-48" />
              <Sk className="h-4 w-full" />
              <FieldSk label="w-14" />
              <FieldSk label="w-28" />
              <FieldSk label="w-36" />
              <Sk className="h-12 w-full" />
            </>
          )}
        </div>
      </SkeletonPage>
    </AuthShell>
  );
}
