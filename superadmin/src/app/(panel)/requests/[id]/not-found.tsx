/**
 * Request not found (prototype `request-detail.html` "not found" block): the id in the
 * address matches no request the signed-in role can see.
 */
import { ButtonLink } from "@/components/ui/Button";
import { adminRoutes } from "@/lib/routes";

export default function RequestNotFound() {
  return (
    <div className="max-w-6xl">
      <div className="bg-surface-card rounded-xl border border-border-subtle p-10 flex flex-col items-center text-center gap-3">
        <h1 className="text-title text-text-heading">This request was not found.</h1>
        <ButtonLink href={adminRoutes.requests()} variant="secondary">
          Back to requests
        </ButtonLink>
      </div>
    </div>
  );
}
