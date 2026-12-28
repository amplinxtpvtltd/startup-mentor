import type { Metadata } from "next";
import { AssociationEndedScreen } from "@/components/mentor/association/AssociationEndedScreen";
import { getEndedAssociation } from "@/lib/mentor/api";

export const metadata: Metadata = { title: "Association ended" };

/** Shown when the association with AmpliNxt has ended (/mentor/association-ended, Mentor PRD M-25). */
export default async function AssociationEndedPage() {
  const ended = await getEndedAssociation();
  return <AssociationEndedScreen ended={ended} />;
}
