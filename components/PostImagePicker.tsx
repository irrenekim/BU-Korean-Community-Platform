"use client";

import { useLanguage } from "@/components/LanguageProvider";

import Image from "next/image";
import { useEffect, useState, type ChangeEvent } from "react";
import { MAX_IMAGES, optimizePostImage } from "@/lib/post-images";
import PostImages from "./PostImages";

export type PendingImage = { id: string; file: File };

function Preview({ file }: { file: File }) {
  const { t: ui } = useLanguage();
  const [url, setUrl] = useState("");
  useEffect(() => {
    const reader = new FileReader();
    reader.onload = () => setUrl(String(reader.result));
    reader.readAsDataURL(file);
    return () => { reader.onload = null; reader.abort(); };
  }, [file]);
  return url ? <Image src={url} alt={ui("Selected photo")} width={160} height={120} unoptimized className="h-28 w-full object-contain" /> : null;
}

export default function PostImagePicker({ existing, pending, onExistingChange, onPendingChange, busy, onBusyChange }: {
  existing: string[];
  pending: PendingImage[];
  onExistingChange: (paths: string[]) => void;
  onPendingChange: (images: PendingImage[]) => void;
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
}) {
  const { t: ui } = useLanguage();
  const [error, setError] = useState("");
  async function select(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    setError("");
    if (!files.length) return;
    if (existing.length + pending.length + files.length > MAX_IMAGES) {
      setError("You can add up to 5 photos per post.");
      return;
    }
    onBusyChange(true);
    try {
      const additions: PendingImage[] = [];
      for (const file of files) additions.push({ id: crypto.randomUUID(), file: await optimizePostImage(file) });
      onPendingChange([...pending, ...additions]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not process the photo.");
    } finally {
      onBusyChange(false);
    }
  }
  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium">{ui("Photos")} ({existing.length + pending.length}/5)
        <input type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={busy}
          onChange={(event) => void select(event)} className="mt-2 block w-full text-sm" />
      </label>
      <p className="text-sm text-gray-500">{ui("JPG, PNG, WebP · Up to 5 photos · 5MB each after compression · Long edge up to 1920px")}</p>
      {existing.map((path, index) => (
        <div key={path} className="rounded-xl border p-2">
          <PostImages paths={[path]} />
          <button type="button" disabled={busy} onClick={() => onExistingChange(existing.filter((value) => value !== path))}
            className="text-sm text-red-700">{ui("Photo {0}", {0: index + 1})} {ui("Remove")}</button>
        </div>
      ))}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {pending.map((image) => <div key={image.id} className="rounded-xl border p-2">
          <Preview file={image.file} />
          <p className="text-xs text-gray-500">{(image.file.size / 1024 / 1024).toFixed(2)}{ui("MB")}</p>
          <button type="button" disabled={busy} onClick={() => onPendingChange(pending.filter((value) => value.id !== image.id))}
            className="text-sm text-red-700">{ui("Remove")}</button>
        </div>)}
      </div>
      {busy && <p role="status" className="text-sm">{ui("Processing photos…")}</p>}
      {error && <p role="alert" className="text-sm text-red-700">{ui(error)}</p>}
    </div>
  );
}
