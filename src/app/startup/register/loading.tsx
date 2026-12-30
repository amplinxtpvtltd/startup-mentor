import { WizardSkeleton } from "@/components/states/FormSkeletons";

/** Shown while a registration step loads the saved answers. */
export default function Loading() {
  return <WizardSkeleton />;
}
