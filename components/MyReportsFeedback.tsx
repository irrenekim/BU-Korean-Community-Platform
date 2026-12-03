"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { useSupabase } from "@/lib/supabase/client";
import { timeAgo } from "@/lib/format";
import { FEEDBACK_STATUS, KINDS, type FeedbackItem } from "@/lib/feedback";
import { REASONS } from "./ReportButton";
import { categories, type CategorySlug } from "@/lib/categories";

// My settings → "My reports & feedback": what you've sent and what the team did with it.
// Nobody else sees this (database rules only return your own rows).

type ReportStatus = "new" | "reviewed" | "dismissed";
type MyReport = {
  id: number;
  post_id: number;
  withdrawn?: boolean;
  reason: string;
  details: string | null;
  status: ReportStatus;
  created_at: string;
  posts: { title: string; category: string } | null;
};

const REPORT_STATUS: Record<ReportStatus, { label: string; className: string }> = {
  new: { label: "Waiting for review", className: "bg-gray-100 text-gray-600" },
  reviewed: { label: "Team took action", className: "bg-green-100 text-green-800" },
  dismissed: { label: "Reviewed, no action", className: "bg-brand-soft text-brand-dark" },
};

export default function MyReportsFeedback() {
  const { t: ui, language } = useLanguage();
  const supabase = useSupabase();
  const [tab, setTab] = useState<"feedback" | "reports">("feedback");
  const [feedback, setFeedback] = useState<FeedbackItem[] | null>(null);
  const [reports, setReports] = useState<MyReport[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<number | null>(null);

  useEffect(() => {
    let ignore = false;
    (async () => {
      const [fb, rp] = await Promise.all([
        supabase.from("feedback").select("id,author_name,kind,page,message,status,created_at")
          .order("created_at", { ascending: false }).limit(50),
        supabase.from("reports").select("id,post_id,reason,details,status,created_at,posts(title,category)")
          .order("created_at", { ascending: false }).limit(50),
      ]);
      if (ignore) return;
      setFeedback(fb.error ? [] : (fb.data as FeedbackItem[]));
      setReports(rp.error ? [] : (rp.data as unknown as MyReport[]));
      if (fb.error || rp.error) setError("Some of this couldn’t load. Try again later.");
    })();
    return () => { ignore = true; };
  }, [supabase]);

  async function withdraw(id: number) {
    if (!confirm(ui("Withdraw this report? The post will show for you again."))) return;
    setBusy(id);
    const { error: deleteError } = await supabase.from("reports").delete().eq("id", id).eq("status", "new").select("id").single();
    setBusy(null);
    if (deleteError) return setError("Couldn’t withdraw it. The team may have already reviewed it.");
    // Keep it in the list, marked withdrawn, with a link back to the post.
    setReports((list) => list?.map((r) => (r.id === id ? { ...r, withdrawn: true } : r)) ?? null);
  }

  const tabs = [
    { id: "feedback" as const, label: "Feedback", count: feedback?.length },
    { id: "reports" as const, label: "Reports", count: reports?.filter((r) => !r.withdrawn).length },
  ];

  return (
    <section className="card space-y-4 p-5" aria-labelledby="my-reports-feedback">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="my-reports-feedback" className="section-title">{ui("My reports & feedback")}</h2>
          <p className="muted">{ui("Only you and the team can see these.")}</p>
        </div>
        <div role="tablist" aria-label={ui("My reports & feedback")} className="inline-flex rounded-full bg-gray-100 p-1">
          {tabs.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
              className={`rounded-full px-3 py-1 text-sm font-semibold transition ${tab === t.id ? "bg-white text-ink shadow-sm" : "text-gray-500 hover:text-ink"}`}>
              {ui(t.label)}{t.count ? <span className="ml-1 font-normal text-gray-500">{t.count}</span> : null}
            </button>
          ))}
        </div>
      </div>

      {error && <p role="alert" className="text-sm text-brand">{ui(error)}</p>}

      <div role="tabpanel">
        {tab === "feedback" ? (
          !feedback ? <p role="status" className="muted">{ui("Loading…")}</p> : feedback.length === 0 ? (
            <p className="muted">{ui("You haven’t sent any feedback yet.")}{" "}
              <Link href="/feedback?from=/settings" className="font-semibold text-brand hover:underline">{ui("Send feedback")}</Link></p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {feedback.map((item) => (
                <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-sm">
                    <span className="tag">{ui(KINDS.find((k) => k.value === item.kind)?.label)}</span>
                    {item.page && <span className="tag bg-gray-100 text-gray-600">{ui(item.page)}</span>}
                    <span className="text-gray-400">{timeAgo(item.created_at, language)}</span>
                    <span className={`ml-auto rounded-full px-2 py-0.5 text-xs font-semibold ${FEEDBACK_STATUS[item.status].className}`}>{ui(FEEDBACK_STATUS[item.status].label)}</span>
                  </div>
                  <p className="mt-1.5 line-clamp-3 whitespace-pre-wrap break-words text-sm text-gray-800">{item.message}</p>
                </li>
              ))}
            </ul>
          )
        ) : (
          !reports ? <p role="status" className="muted">{ui("Loading…")}</p> : reports.length === 0 ? (
            <p className="muted">{ui("You haven’t reported any posts.")}</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {reports.map((report) => {
                const status = report.withdrawn
                  ? { label: "Withdrawn", className: "bg-gray-100 text-gray-500" }
                  : REPORT_STATUS[report.status] ?? REPORT_STATUS.new;
                const category = report.posts?.category as CategorySlug | undefined;
                const where = categories.find((c) => c.slug === category);
                return (
                  <li key={report.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-sm">
                      <span className="tag">{ui(REASONS.find((r) => r.value === report.reason)?.label ?? "Something else")}</span>
                      <span className="text-gray-400">{timeAgo(report.created_at, language)}</span>
                      <span className={`ml-auto rounded-full px-2 py-0.5 text-xs font-semibold ${status.className}`}>{ui(status.label)}</span>
                    </div>
                    <p className="mt-1.5 truncate text-sm font-semibold">
                      {report.posts?.title ?? ui("Post was removed")}
                    </p>
                    {report.details && <p className="mt-0.5 line-clamp-2 break-words text-sm text-gray-600">{report.details}</p>}
                    {report.withdrawn && where && (
                      <p className="mt-1 text-sm">
                        <span className="text-gray-600">{ui("The post is back in {0}.", {0: ui(where.label)})}</span>{" "}
                        <Link href={`/${where.slug}?post=${report.post_id}`} className="font-semibold text-brand hover:underline">{ui("View post")}</Link>
                      </p>
                    )}
                    {report.status === "new" && !report.withdrawn && (
                      <button type="button" disabled={busy === report.id} onClick={() => void withdraw(report.id)}
                        className="mt-1 text-sm font-semibold text-brand hover:underline disabled:opacity-40">{ui("Withdraw report")}</button>
                    )}
                  </li>
                );
              })}
            </ul>
          )
        )}
      </div>
    </section>
  );
}
