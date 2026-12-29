import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { adminRoutes } from "@/lib/routes";

/** Shown when the mentor id is unknown (prototype `mentor-detail.html` #not-found). */
export default function MentorMonitoringNotFound() {
  return (
    <div className="max-w-5xl">
      <Card padding="none" className="p-10 flex flex-col items-center text-center gap-3">
        <h1 className="text-title text-text-heading">This mentor was not found.</h1>
        <ButtonLink href={adminRoutes.monitoring()} variant="secondary">
          Back to monitoring
        </ButtonLink>
      </Card>
    </div>
  );
}
