/**
 * Support message not found (prototype `support-detail.html`, "not found" state):
 * shown when the id in the address does not exist (deleted, mistyped or never existed).
 */
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { adminRoutes } from "@/lib/routes";

export default function SupportMessageNotFound() {
  return (
    <div className="max-w-3xl">
      <h1 className="sr-only">Support message</h1>
      <div className="bg-surface-card rounded-xl border border-border-subtle">
        <EmptyState
          icon="search_off"
          title="This message was not found."
          action={
            <ButtonLink href={adminRoutes.support} variant="secondary" icon="arrow_back">
              Back to support
            </ButtonLink>
          }
        />
      </div>
    </div>
  );
}
