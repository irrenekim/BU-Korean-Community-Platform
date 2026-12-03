"use client";

import { useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { useSupabase } from "@/lib/supabase/client";

export const REASONS = [
  { value: "spam", label: "Spam or ad" },
  { value: "harassment", label: "Harassment or hate" },
  { value: "inappropriate", label: "Inappropriate content" },
  { value: "scam", label: "Scam or fake listing" },
  { value: "other", label: "Something else" },
] as const;

type Reason = (typeof REASONS)[number]["value"];

// "Report" link on a post. Opens a small form under the post.
// onReported runs after a report is saved, so the list can hide the post for this person.
export default function ReportButton({ postId, onReported }: { postId: number; onReported: (postId: number) => void }) {
  const { t: ui } = useLanguage();
  const supabase = useSupabase();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<Reason | null>(null);
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  async function send() {
    if (!reason) { setError(ui("Pick a reason first.")); return; }
    setSending(true);
    setError("");
    const { error: sendError } = await supabase.from("reports").insert({
      post_id: postId,
      reason,
      details: details.trim() || null,
    });
    setSending(false);
    // 23505 = already reported this post. Treat it as done.
    if (sendError && sendError.code !== "23505") {
      setError(ui("Couldn't send the report. Try again."));
      return;
    }
    setOpen(false);
    onReported(postId);
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)}
        className="ml-auto text-sm font-medium text-gray-400 hover:text-danger">
        {ui("Report")}
      </button>
    );
  }

  return (
    <div className="mt-3 w-full rounded-2xl bg-gray-50 p-4 ring-1 ring-gray-200" role="group" aria-label={ui("Report this post")}>
      <p className="text-sm font-bold">{ui("Why are you reporting this post?")}</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {REASONS.map((r) => (
          <button key={r.value} type="button" aria-pressed={reason === r.value}
            onClick={() => setReason(r.value)}
            className={`chip px-3 py-1 text-xs ${reason === r.value ? "chip-on" : ""}`}>
            {ui(r.label)}
          </button>
        ))}
      </div>
      <label className="mt-3 block text-xs font-medium text-gray-600">
        {ui("Anything else the team should know? (optional)")}
        <textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={2} maxLength={500}
          className="input mt-1 resize-y text-sm" />
      </label>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => void send()} disabled={sending} className="btn-primary px-4 py-1.5 text-sm">
          {sending ? ui("Sending…") : ui("Send report")}
        </button>
        <button type="button" onClick={() => { setOpen(false); setError(""); }} className="btn-secondary px-4 py-1.5 text-sm">
          {ui("Cancel")}
        </button>
        <span className="muted text-xs">{ui("Only the team sees reports. The poster isn't told who reported.")}</span>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
