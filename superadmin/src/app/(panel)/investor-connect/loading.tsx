import { Sk, SkeletonPage } from "@/components/ui/Skeleton";

/**
 * Investor Connect loading skeleton, copied from the prototype (`investor-connect.html`):
 * real title and section headings, grey blocks for the count, buttons and rows.
 */
export default function InvestorConnectLoading() {
  const card = "bg-surface-card rounded-xl border border-border-subtle p-5 flex flex-col gap-3";
  return (
    <SkeletonPage>
      <div className="max-w-5xl flex flex-col gap-5">
        <div>
          <p className="text-headline-sm lg:text-headline-md text-text-heading">Investor Connect</p>
          <Sk className="h-4 w-96 max-w-full mt-2" />
        </div>
        <div className={card}>
          <p className="text-title text-text-heading">Intro requests</p>
          <div className="flex justify-between gap-4">
            <Sk className="h-4 w-64" />
            <Sk className="h-10 w-32 hidden lg:block" />
          </div>
          <Sk className="h-11 w-full lg:hidden" />
        </div>
        <div className={card}>
          <div className="flex justify-between gap-4">
            <p className="text-title text-text-heading">Investors</p>
            <Sk className="h-10 w-32 hidden lg:block" />
          </div>
          <Sk className="h-11 w-full lg:hidden" />
          <Sk className="h-4 w-3/4" />
          <Sk className="h-4 w-2/3" />
        </div>
        <div className={card}>
          <div className="flex justify-between gap-4">
            <p className="text-title text-text-heading">Startups that opted in</p>
            <Sk className="h-10 w-44 hidden lg:block" />
          </div>
          <Sk className="h-11 w-full lg:hidden" />
          <Sk className="h-4 w-3/4" />
          <Sk className="h-4 w-2/3" />
          <Sk className="h-4 w-3/5" />
        </div>
      </div>
    </SkeletonPage>
  );
}
