import { ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { startupRoutes } from "@/lib/portal/routes";

/**
 * "AmpliNxt needs more documents" (Startup PRD S-10). Shown on the dashboard and on Application &
 * Selection while the application status is "documents requested". `note` comes from the server and lists
 * the documents. The files are uploaded on Edit profile, in the Documents section.
 */
export function DocumentsBanner({ note }: { note: string }) {
  return (
    <section aria-labelledby="documents-h" className="rounded-xl bg-warning-container p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
      <Icon name="upload_file" size={24} className="text-status-warning shrink-0" />
      <div className="min-w-0 flex-1">
        <h2 id="documents-h" className="text-title text-text-heading">AmpliNxt needs more documents</h2>
        <p className="text-body-md text-on-surface mt-0.5 break-words">{note}</p>
      </div>
      <ButtonLink href={startupRoutes.profileEdit} className="shrink-0">
        Upload documents
      </ButtonLink>
    </section>
  );
}
