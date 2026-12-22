"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { startupRoutes } from "@/lib/portal/routes";
import { REGISTRATION_DOCS, saveRegistrationDraft, type RegistrationDoc, type Step5Draft } from "@/lib/startup/registration";
import { readStored } from "@/lib/storage";
import { useAutosave } from "@/lib/useAutosave";
import { useMounted } from "@/lib/useMounted";
// PROTOTYPE ONLY – remove before release: prefilled documents (names only) and the browser-kept draft.
import { DEMO_STEP5, draftKey } from "@/demo/startup/registrationDemo";
import { DocumentRow, type PickedFile } from "./DocumentRow";
import { WizardFrame } from "./WizardFrame";

const saveStep5 = (data: Step5Draft) => saveRegistrationDraft(5, data);
const TITLE = "Documents";
const SUBTITLE = "Upload your pitch deck and company documents.";

type DocId = RegistrationDoc["id"];
type Files = Partial<Record<DocId, PickedFile>>;

/** Step 5 of the registration wizard: Documents (Startup PRD S-07). */
export function Step5Form({ serverDraft }: { serverDraft: Step5Draft | null }) {
  const mounted = useMounted();
  if (!mounted) {
    return (
      <WizardFrame step={5} title={TITLE} subtitle={SUBTITLE} saving={false}>
        <div className="h-96" aria-hidden="true" />
      </WizardFrame>
    );
  }
  return <Step5Editor serverDraft={serverDraft} />;
}

function Step5Editor({ serverDraft }: { serverDraft: Step5Draft | null }) {
  const router = useRouter();
  const [files, setFiles] = useState<Files>(() => {
    const source = readStored<Step5Draft | null>(draftKey(5), null) ?? serverDraft ?? DEMO_STEP5;
    const start: Files = {};
    for (const doc of REGISTRATION_DOCS) {
      const saved = source[doc.id];
      if (saved) start[doc.id] = { name: saved.name, size: saved.size };
    }
    return start;
  });
  const [errors, setErrors] = useState<Partial<Record<DocId, string>>>({});
  const rows = useRef<Partial<Record<DocId, HTMLDivElement | null>>>({});

  // What is saved: names and sizes only (the temporary preview links never leave this browser).
  const draft = useMemo<Step5Draft>(() => {
    const meta: Step5Draft = {};
    for (const doc of REGISTRATION_DOCS) {
      const file = files[doc.id];
      if (file) meta[doc.id] = { name: file.name, size: file.size };
    }
    return meta;
  }, [files]);
  const { saving, failed } = useAutosave(saveStep5, draft);

  // Free the temporary preview links when the screen closes.
  const filesRef = useRef(files);
  useEffect(() => {
    filesRef.current = files;
  }, [files]);
  useEffect(
    () => () => {
      Object.values(filesRef.current).forEach((f) => f?.url && URL.revokeObjectURL(f.url));
    },
    [],
  );

  const requiredDocs = REGISTRATION_DOCS.filter((d) => d.required);
  const readyCount = requiredDocs.filter((d) => files[d.id]).length;

  function pick(doc: RegistrationDoc, file: File) {
    const old = files[doc.id]?.url;
    if (old) URL.revokeObjectURL(old);
    setFiles({ ...files, [doc.id]: { name: file.name, size: file.size, url: URL.createObjectURL(file) } });
    setErrors({ ...errors, [doc.id]: "" });
  }

  function remove(doc: RegistrationDoc) {
    const old = files[doc.id]?.url;
    if (old) URL.revokeObjectURL(old);
    const next = { ...files };
    delete next[doc.id];
    setFiles(next);
  }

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
      error={errors[doc.id] ?? ""}
      onPick={(file) => pick(doc, file)}
      onRemove={() => remove(doc)}
      onError={(message) => setErrors({ ...errors, [doc.id]: message })}
      rowRef={(element) => {
        rows.current[doc.id] = element;
      }}
    />
  );

  return (
    <WizardFrame step={5} title={TITLE} subtitle={SUBTITLE} saving={saving} failed={failed} hideTitle>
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
