import type { Metadata } from "next";
import { Suspense } from "react";
import { NotFoundScreen } from "@/components/states/NotFoundScreen";

export const metadata: Metadata = { title: "Page not found" };

/** The 404 page for every address that does not exist (Mentor PRD M-E1). */
export default function NotFound() {
  return (
    <Suspense fallback={null}>
      <NotFoundScreen />
    </Suspense>
  );
}
