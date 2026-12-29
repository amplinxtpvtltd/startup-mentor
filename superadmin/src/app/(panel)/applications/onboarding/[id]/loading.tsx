import { Sk, SkeletonPage } from "@/components/ui/Skeleton";

/**
 * Verify documents loading skeleton (prototype `verify-docs.html`): real title, two
 * document cards, the info line and the action bar (fixed at the bottom on phones).
 */
export default function VerifyDocsLoading() {
  return (
    <SkeletonPage>
      <div className="max-w-5xl flex flex-col gap-5">
        <Sk className="h-4 w-40 hidden lg:block" />
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-headline-sm lg:text-headline-md text-text-heading">Verify documents</p>
          <Sk className="h-6 w-32 rounded-full" />
        </div>
        <Sk className="h-4 w-56 -mt-3" />
        <div className="flex flex-col gap-3">
          {["w-44", "w-40"].map((w) => (
            <div key={w} className="bg-surface-card rounded-xl border border-border-subtle p-5 flex flex-col gap-3">
              <div className="flex gap-3">
                <Sk className={`h-5 ${w}`} />
                <Sk className="h-6 w-32 rounded-full" />
              </div>
              <Sk className="h-4 w-64" />
              <Sk className="h-10 w-40" />
            </div>
          ))}
        </div>
        <Sk className="h-4 w-96 max-w-full" />
        <div className="hidden lg:flex justify-end gap-3 pt-4 border-t border-border-subtle">
          <Sk className="h-11 w-36" />
          <Sk className="h-11 w-52" />
        </div>
        <div className="lg:hidden fixed bottom-0 inset-x-0 bg-surface-card border-t border-border-subtle p-4 flex flex-col gap-2">
          <Sk className="h-11 w-full" />
          <Sk className="h-11 w-full" />
        </div>
      </div>
    </SkeletonPage>
  );
}
