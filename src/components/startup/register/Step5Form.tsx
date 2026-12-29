"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { startupRoutes } from "@/lib/portal/routes";
import { REGISTRATION_DOCS, removeRegistrationDoc, uploadRegistrationDoc, type RegistrationDoc, type Step5Draft } from "@/lib/startup/registration";
import { DocumentRow } from "./DocumentRow";
import { WizardFrame } from "./WizardFrame";

const TITLE = "Documents";
const SUBTITLE = "Upload your pitch deck and company documents.";

type DocId = RegistrationDoc["id"];

/**
 * Step 5 of the registration wizard: Documents (Startup PRD S-07).
 * There is no draft here: a file is uploaded and recorded as soon as it is picked, and removed at once by Remove.
 */
export function Step5Form({ serverDraft }: { serverDraft: Step5Draft }) {
  const router = useRouter();
  const [files, setFiles] = useState<Step5Draft>(serverDraft);
  // The documents that are being uploaded or removed right now.
  const [busy, setBusy] = useState<ReadonlySet<DocId>>(new Set());
  const [errors, setErrors] = useState<Partial<Record<DocId, string>>>({});
  const rows = useRef<Partial<Record<DocId, HTMLDivElement | null>>>({});

  // Free the temporary preview links (made for files picked in this visit) when the screen closes.
  const previews = useRef<string[]>([]);
  useEffect(() => {
    const links = previews.current;
    return () => links.forEach((link) => URL.revokeObjectURL(link));
  }, []);

  /** Runs one upload or removal: row busy, old error gone, and a message in the row when it fails. */
  async function run(doc: RegistrationDoc, work: () => Promise<void>, message: string) {
    if (busy.has(doc.id)) return;
    setBusy((current) => new Set(current).add(doc.id));
    setErrors((current) => ({ ...current, [doc.id]: "" }));
    try {
      await work();
    } catch {
      setErrors((current) => ({ ...current, [doc.id]: message }));
    } finally {
      setBusy((current) => new Set([...current].filter((id) => id !== doc.id)));
    }
  }

  const requiredDocs = REGISTRATION_DOCS.filter((d) => d.required);
  const readyCount = requiredDocs.filter((d) => files[d.id]).length;

  const pick = (doc: RegistrationDoc, file: File) =>
    run(
      doc,
      async () => {
        const saved = await uploadRegistrationDoc(doc.id, file, files[doc.id]?.path);
        const url = URL.createObjectURL(file);
        previews.current.push(url);
        setFiles((current) => ({ ...current, [doc.id]: { ...saved, url } }));
      },
      "The file could not be uploaded. Please try again.",
    );

  const remove = (doc: RegistrationDoc) =>
    run(
      doc,
      async () => {
        await removeRegistrationDoc(doc.id, files[doc.id]?.path ?? "");
        setFiles((current) => ({ ...current, [doc.id]: undefined }));
      },
      "The file could not be removed. Please try again.",
    );

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const missing = requiredDocs.filter((d) => !files[d.id]);
    const found: Partial<Record<DocId, string>> = {};
    for (const doc of missing) found[doc.id] = `${doc.label} is required.`;
    setErrors(found);
    const first = missing[0];
    if (!first) {
      router.push(startupRoutes.registerStep(6));
      return;
    }
    const row = rows.current[first.id];
    row?.scrollIntoView({ behavior: "smooth", block: "center" });
    row?.querySelector("button")?.focus();
  }

  const renderRow = (doc: RegistrationDoc) => (
    <DocumentRow
      key={doc.id}
      doc={doc}
      file={files[doc.id]}
      busy={busy.has(doc.id)}
      error={errors[doc.id] ?? ""}
      onPick={(file) => void pick(doc, file)}
      onRemove={() => void remove(doc)}
      onError={(message) => setErrors({ ...errors, [doc.id]: message })}
      rowRef={(element) => {
        rows.current[doc.id] = element;
      }}
    />
  );

  return (
    <WizardFrame step={5} title={TITLE} subtitle={SUBTITLE} saving={busy.size > 0} nextBusy={busy.size > 0} hideTitle>
      <div className="flex items-start justify-between gap-3 mb-6">
        <div>
          <h1 className="text-headline-md text-text-heading">{TITLE}</h1>
          <p className="text-body-md text-text-caption mt-1">{SUBTITLE}</p>
        </div>
        <span className="shrink-0 mt-1 text-body-sm font-semibold text-primary-container bg-surface-container-low px-2.5 py-1 rounded-full">{`${readyCount} of ${requiredDocs.length} required`}</span>
      </div>
      <form id="step-form" onSubmit={handleSubmit} noValidate>
        <h2 className="text-title text-text-heading mb-3">Pitch deck</h2>
        <div className="space-y-3">{REGISTRATION_DOCS.filter((d) => d.group === "pitch").map(renderRow)}</div>

        <div className="my-8 h-px bg-border-subtle" />

        <h2 className="text-title text-text-heading">Company documents</h2>
        <p className="text-body-sm text-text-caption mt-0.5 mb-3">PDF or JPG, max 10 MB each.</p>
        <div className="space-y-3">{REGISTRATION_DOCS.filter((d) => d.group === "company").map(renderRow)}</div>
      </form>
    </WizardFrame>
  );
}
