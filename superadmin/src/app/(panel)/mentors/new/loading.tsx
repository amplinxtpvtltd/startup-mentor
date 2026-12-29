import { Sk, SkeletonPage } from "@/components/ui/Skeleton";

/** Add mentor loading skeleton (prototype `add-mentor.html`): real heading, stepper and form blocks. */
export default function AddMentorLoading() {
  return (
    <SkeletonPage>
      <div className="max-w-3xl flex flex-col gap-5">
        <Sk className="h-4 w-36 hidden lg:block" />
        <h1 className="text-headline-sm lg:text-headline-md text-text-heading">Add mentor</h1>
        <div className="flex gap-3">
          <Sk className="h-8 w-28 rounded-full" />
          <Sk className="h-8 w-28 rounded-full" />
          <Sk className="h-8 w-28 rounded-full" />
        </div>
        <div className="bg-surface-card rounded-xl border border-border-subtle p-5 flex flex-col gap-4">
          <Sk className="h-12 w-full" />
          <Sk className="h-12 w-full" />
          <Sk className="h-12 w-full" />
          <Sk className="h-12 w-2/3" />
        </div>
      </div>
    </SkeletonPage>
  );
}
