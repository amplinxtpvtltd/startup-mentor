import { NotFoundCard } from "@/components/applications/NotFoundCard";
import { adminRoutes } from "@/lib/routes";

/** Shown when `/applications/profile-edits/<id>` matches no profile edit (prototype "not found" state). */
export default function ProfileEditNotFound() {
  return <NotFoundCard text="This profile edit was not found." backHref={adminRoutes.applications("profile-edits")} backLabel="Back to profile edits" />;
}
