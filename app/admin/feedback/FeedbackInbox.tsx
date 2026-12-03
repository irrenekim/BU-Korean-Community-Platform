"use client";

import { useEffect, useState } from "react";
import { useSession } from "@clerk/nextjs";
import { useLanguage } from "@/components/LanguageProvider";
import { FEEDBACK_STATUS, KINDS, type FeedbackItem } from "@/lib/feedback";
import { timeAgo } from "@/lib/format";

type Result = { items: FeedbackItem[]; total: number };
export default function FeedbackInbox() {
  const { t: ui, language } = useLanguage();
  const { session } = useSession();
  const sessionId = session?.id;
  const [page, setPage] = useState(0);
  const [reload, setReload] = useState(0);
  const [result, setResult] = useState<{ sessionId: string; page: number; reload: number; data?: Result; error?: boolean } | null>(null);
  useEffect(() => {
    if (!sessionId) return;
    const controller = new AbortController();
    fetch(`/api/admin/feedback?page=${page}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("unavailable");
        return response.json() as Promise<Result>;
      }).then((data) => {
        if (!controller.signal.aborted) setResult({ sessionId, page, reload, data });
      }).catch(() => {
        if (!controller.signal.aborted) setResult({ sessionId, page, reload, error: true });
      });
    return () => controller.abort();
  }, [sessionId, page, reload]);
  // Never retain another session's inbox during an account switch.
  const current = sessionId && result?.sessionId === sessionId && result.page === page && result.reload === reload ? result : null;
  const data = current?.data;
  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-6 lg:py-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[28px] font-extrabold">{ui("Feedback inbox")}</h1>
        <button type="button" className="btn-secondary" onClick={() => setReload((value) => value + 1)}>{ui("Refresh")}</button>
      </div>
      {current?.error ? <p role="alert">{ui("Could not load feedback. Try again.")}</p>
        : !data ? <p role="status">{ui("Loading…")}</p>
        : <>
          <p className="muted">{ui("{0} feedback submissions", { 0: data.total })}</p>
          {data.items.length === 0 ? <p>{ui("No feedback yet.")}</p> : (
            <ul className="space-y-3">
              {data.items.map((item) => {
                const status = FEEDBACK_STATUS[item.status] ?? FEEDBACK_STATUS.new;
                return <li key={item.id} className="card space-y-3 p-5">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-semibold">{item.author_name}</span>
                    <span className="text-gray-500">{timeAgo(item.created_at, language)}</span>
                    <span className={`ml-auto rounded-full px-2 py-0.5 text-xs ${status.className}`}>{ui(status.label)}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className="tag">{ui(KINDS.find((kind) => kind.value === item.kind)?.label)}</span>
                    {item.page && <span className="tag">{ui(item.page)}</span>}
                  </div>
                  <p className="whitespace-pre-wrap break-words">{item.message}</p>
                </li>;
              })}
            </ul>
          )}
          <div className="flex items-center justify-between gap-3">
            <button className="btn-secondary" disabled={page === 0} onClick={() => setPage((value) => value - 1)}>{ui("Previous")}</button>
            <span className="text-sm">{ui("Page {0}", { 0: page + 1 })}</span>
            <button className="btn-secondary" disabled={(page + 1) * 50 >= data.total} onClick={() => setPage((value) => value + 1)}>{ui("Next")}</button>
          </div>
        </>}
    </main>
  );
}
