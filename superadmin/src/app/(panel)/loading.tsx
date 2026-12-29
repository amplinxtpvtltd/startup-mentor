import { ListPageSkeleton } from "@/components/ui/Skeleton";

/** Default loading skeleton for panel pages that do not have their own `loading.tsx`. */
export default function PanelLoading() {
  return <ListPageSkeleton />;
}
