import { Sk, SkeletonPage } from "@/components/ui/Skeleton";

/**
 * Support message loading skeleton, copied from the prototype (`support-detail.html`):
 * real title and card headings, grey blocks for the data, and the "Send reply" bar
 * (fixed at the bottom on phones).
 */
export default function SupportMessageLoading() {
  const card = "bg-surface-card rounded-xl border border-border-subtle p-5 flex flex-col gap-3";
  return (
    <SkeletonPage>
      <div className="max-w-3xl flex flex-col gap-5">
        <Sk className="h-4 w-32 hidden lg:block" />
        <div className="flex gap-3 items-center">
          <h1 className="text-headline-sm lg:text-headline-md text-text-heading">Support message</h1>
          <Sk className="h-6 w-16 rounded-full" />
        </div>
        <div className={card}>
          <h2 className="text-title text-text-heading">Message</h2>
          <Sk className="h-4 w-52" />
          <Sk className="h-4 w-36" />
          <Sk className="h-4 w-40" />
          <Sk className="h-4 w-full" />
        </div>
        <div className={card}>
          <h2 className="text-title text-text-heading">Reply</h2>
          <Sk className="h-28 w-full" />
          <Sk className="h-4 w-72 max-w-full" />
        </div>
        <Sk className="hidden lg:block h-11 w-32" />
        <div className="lg:hidden fixed bottom-0 inset-x-0 bg-surface-card border-t border-border-subtle p-4">
          <Sk className="h-11 w-full" />
        </div>
      </div>
    </SkeletonPage>
  );
}
