/**
 * The blank NDA and MoA that new mentors download, sign and upload (Mentor PRD M-13, M-14). Server-only.
 * Without both, no mentor can finish onboarding. Every upload is a new version; mentors get the newest.
 * Migration `20261229170000_mentor_portal_gaps.sql`, section 2.
 */
import { randomUUID } from "node:crypto";
import { templateFileName } from "@/lib/server/templateFiles";
import { must } from "@/lib/supabase/result";
import { createClient } from "@/lib/supabase/server";
import { call } from "./data";
import { MENTOR_TEMPLATES, type MentorTemplate, type MentorTemplateKind } from "./model";

export async function getMentorTemplates(): Promise<MentorTemplate[]> {
  const rows = must(
    "mentor_agreement_templates",
    await (await createClient()).from("mentor_agreement_templates").select("kind, version, file_name").order("version", { ascending: false }),
  ) as { kind: MentorTemplateKind; version: number; file_name: string }[];
  return MENTOR_TEMPLATES.flatMap(({ kind }) => {
    const newest = rows.find((r) => r.kind === kind);
    return newest ? [{ kind, fileName: newest.file_name, version: newest.version }] : [];
  });
}

/** Saves a new version of one template (a PDF already checked by the server action). */
export async function addMentorTemplate(kind: MentorTemplateKind, file: { name: string; bytes: Uint8Array }): Promise<void> {
  const path = `templates/${kind}-${randomUUID()}.pdf`; // a random name: an old version is never overwritten
  const { error } = await (await createClient()).storage.from("mentor-docs").upload(path, file.bytes, { contentType: "application/pdf", upsert: false });
  if (error) throw new Error(`upload mentor-docs: ${error.message}`);
  await call("admin_add_mentor_template", { p_kind: kind, p_path: path, p_file_name: templateFileName(file.name) });
}
