"use client";

import { useId, useState, type ChangeEvent } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { MAX_FILES, checkPdf, fileSize, type PostFile } from "@/lib/post-files";

export type PendingFile = { id: string; file: File };

// Post form: attach up to 3 PDFs. They upload when the post is saved.
export default function PostFilePicker({ existing, pending, onExistingChange, onPendingChange, busy }: {
  existing: PostFile[];
  pending: PendingFile[];
  onExistingChange: (files: PostFile[]) => void;
  onPendingChange: (files: PendingFile[]) => void;
  busy: boolean;
}) {
  const { t: ui } = useLanguage();
  const inputId = useId();
  const [error, setError] = useState("");
  const count = existing.length + pending.length;

  async function select(event: ChangeEvent<HTMLInputElement>) {
    const chosen = Array.from(event.target.files ?? []);
    event.target.value = "";
    setError("");
    if (!chosen.length) return;
    if (count + chosen.length > MAX_FILES) {
      setError("You can attach up to 3 PDFs per post.");
      return;
    }
    try {
      for (const file of chosen) await checkPdf(file);
      onPendingChange([...pending, ...chosen.map((file) => ({ id: crypto.randomUUID(), file }))]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Only PDF files can be attached.");
    }
  }

  const row = (key: string, name: string, size: number, onRemove: () => void) => (
    <li key={key} className="flex items-center gap-2.5 rounded-xl border border-gray-200 px-3 py-2">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-gray-100 text-[10px] font-extrabold text-danger">PDF</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{name}</span>
        <span className="block text-xs text-gray-500">{fileSize(size)}</span>
      </span>
      <button type="button" disabled={busy} onClick={onRemove} className="text-sm text-danger">{ui("Remove")}</button>
    </li>
  );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm font-medium">{ui("PDFs")} ({count}/{MAX_FILES})</span>
        <label htmlFor={inputId}
          className={`btn-secondary cursor-pointer py-1.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand ${busy || count >= MAX_FILES ? "pointer-events-none opacity-50" : ""}`}>
          {ui("Attach PDF")}
          <input id={inputId} type="file" multiple accept="application/pdf,.pdf" disabled={busy || count >= MAX_FILES}
            onChange={(event) => void select(event)} className="sr-only" />
        </label>
      </div>
      <p className="text-sm text-gray-500">{ui("Notes, a lease, a flyer… Up to 3 PDFs, 10MB each.")}</p>
      {count > 0 && (
        <ul className="space-y-2">
          {existing.map((file) => row(file.path, file.name, file.size, () => onExistingChange(existing.filter((item) => item.path !== file.path))))}
          {pending.map((item) => row(item.id, item.file.name, item.file.size, () => onPendingChange(pending.filter((other) => other.id !== item.id))))}
        </ul>
      )}
      {error && <p role="alert" className="text-sm text-danger">{ui(error)}</p>}
    </div>
  );
}
