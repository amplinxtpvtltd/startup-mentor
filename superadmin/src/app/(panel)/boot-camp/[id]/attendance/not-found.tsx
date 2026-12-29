import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { adminRoutes } from "@/lib/routes";

/** Shown when the session id is unknown (prototype `boot-camp-attendance.html` #not-found). */
export default function BootCampSessionNotFound() {
  return (
    <div className="max-w-4xl">
      <Card padding="none" className="p-10 flex flex-col items-center text-center gap-3">
        <h1 className="text-title text-text-heading">This session was not found.</h1>
        <ButtonLink href={adminRoutes.bootCamp} variant="secondary">
          Back to Boot Camp
        </ButtonLink>
      </Card>
    </div>
  );
}
