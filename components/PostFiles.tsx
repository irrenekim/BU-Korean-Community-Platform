"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { useSupabase } from "@/lib/supabase/client";
import { FILE_BUCKET, fileSize, type PostFile } from "@/lib/post-files";

// PDFs attached to a post. Private bucket: links are signed for an hour and
// only issued to BU students allowed by the Storage rules.
export default function PostFiles({ files }: { files: PostFile[] | null | undefined }) {
  const { t: ui } = useLanguage();
  const supabase = useSupabase();
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const list = Array.isArray(files) ? files : [];
  const key = JSON.stringify(list.map((file) => file.path));

  useEffect(() => {
    let active = true;
    async function load() {
      const paths = JSON.parse(key) as string[];
      if (!paths.length) return;
      const { data, error: signingError } = await supabase.storage.from(FILE_BUCKET).createSignedUrls(paths, 3600);
      if (!active) return;
      setError(Boolean(signingError || data?.some((entry) => entry.error)));
      setUrls(Object.fromEntries((data ?? []).flatMap((entry) => entry.signedUrl && entry.path ? [[entry.path, entry.signedUrl]] : [])));
    }
    void load();
    const timer = setInterval(() => void load(), 50 * 60 * 1000);
    return () => { active = false; clearInterval(timer); };
  }, [supabase, key, retry]);

  if (!list.length) return null;
  return (
    <div className="mt-3 space-y-2">
      <ul className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {list.map((file) => {
          const url = urls[file.path];
          const inner = (
            <>
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-gray-100 text-[10px] font-extrabold tracking-wide text-danger">PDF</span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-ink">{file.name}</span>
                <span className="block text-xs text-gray-500">{fileSize(file.size)}</span>
              </span>
            </>
          );
          return (
            <li key={file.path} className="min-w-0 sm:max-w-[280px]">
              {url ? (
                <a href={url} target="_blank" rel="noopener noreferrer" aria-label={ui("Open {0}", { 0: file.name })}
                  className="flex items-center gap-2.5 rounded-xl bg-white px-3 py-2 ring-1 ring-gray-200 transition hover:ring-gray-300">{inner}</a>
              ) : (
                <span className="flex items-center gap-2.5 rounded-xl bg-white px-3 py-2 ring-1 ring-gray-200 opacity-70">{inner}</span>
              )}
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="status" className="text-sm text-danger">{ui("Could not load the PDF. ")}
          <button type="button" onClick={() => setRetry((value) => value + 1)} className="underline">{ui("Retry")}</button>
        </p>
      )}
    </div>
  );
}
