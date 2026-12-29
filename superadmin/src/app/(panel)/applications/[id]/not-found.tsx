import { NotFoundCard } from "@/components/applications/NotFoundCard";
import { adminRoutes } from "@/lib/routes";

/** Shown when `/applications/<id>` matches no application (prototype "not found" state). */
export default function ApplicationNotFound() {
  return <NotFoundCard text="This application was not found." backHref={adminRoutes.applications()} backLabel="Back to applications" />;
}
