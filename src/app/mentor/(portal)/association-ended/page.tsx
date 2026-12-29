import type { Metadata } from "next";
import { AssociationEndedScreen } from "@/components/mentor/association/AssociationEndedScreen";
import { getEndedAssociation } from "@/lib/mentor/api.data";
import { requireMentorAccess } from "@/lib/mentor/guard";

export const metadata: Metadata = { title: "Association ended" };

/** Shown when the association with AmpliNxt has ended (/mentor/association-ended, Mentor PRD M-25). */
export default async function AssociationEndedPage() {
  await requireMentorAccess("ended"); // an active mentor goes to the dashboard
  const ended = await getEndedAssociation();
  return <AssociationEndedScreen ended={ended} />;
}
