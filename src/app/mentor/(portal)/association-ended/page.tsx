import type { Metadata } from "next";
import { AssociationEndedScreen } from "@/components/mentor/association/AssociationEndedScreen";
import { getEndedAssociation } from "@/lib/mentor/api";

export const metadata: Metadata = { title: "Association ended" };

/** Shown when the association with AmpliNxt has ended (/mentor/association-ended, Mentor PRD M-25). */
export default async function AssociationEndedPage({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  const { demo } = await searchParams;
  const ended = await getEndedAssociation(demo); // `demo` is the prototype's ?demo= switch (PROTOTYPE ONLY – remove before release)
  return <AssociationEndedScreen ended={ended} />;
}
