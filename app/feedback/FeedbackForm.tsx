"use client";

import { useLanguage } from "@/components/LanguageProvider";

import { SignInButton, useSession } from "@clerk/nextjs";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useSupabase } from "@/lib/supabase/client";
import { KINDS, type Kind } from "@/lib/feedback";

const PAGES = ["Home", "Academics", "Sports", "Housing", "Plans", "My settings", "Signing in", "Whole site"];

// /feedback?from=/sports pre-picks "Sports"
function pageFromPath(path: string | null) {
  if (!path) return "";
  const first = path.split("/")[1] ?? "";
  if (first === "") return "Home";
  if (first === "settings") return "My settings";
  return PAGES.find((p) => p.toLowerCase() === first.toLowerCase()) ?? "";
}

export default function FeedbackForm() {
  const { t: ui } = useLanguage();
  const { isLoaded, session } = useSession();
  const from = useSearchParams().get("from");
  const firstName = session?.user.firstName?.trim() || session?.user.fullName?.trim().split(" ")[0] || "BU student";

  if (!isLoaded) return <p role="status">{ui("Loading…")}</p>;
  return session ? <Form initialPage={pageFromPath(from)} authorName={firstName} /> : (
    <div className="card flex flex-wrap items-center justify-between gap-3 p-5">
      <p className="text-gray-700">{ui("Log in to send feedback.")}</p>
      <SignInButton mode="modal"><button className="btn-primary">{ui("Log in")}</button></SignInButton>
    </div>
  );
}

function Form({ initialPage, authorName }: { initialPage: string; authorName: string }) {
  const { t: ui } = useLanguage();
  const supabase = useSupabase();
  const [kind, setKind] = useState<Kind>("bug");
  const [page, setPage] = useState(initialPage);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [thanks, setThanks] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    const text = message.trim();
    if (text.length < 5) { setError("Write a little more so the team knows what you mean."); return; }
    setSending(true);
    setError("");
    const { error: sendError } = await supabase
      .from("feedback")
      .insert({ kind, page: page || null, message: text, author_name: authorName.slice(0, 40) });
    setSending(false);
    if (sendError) { setError("Couldn't send it. Check your connection and try again."); return; }
    setMessage("");
    setThanks(true);
  }

  if (thanks) {
    return (
      <div className="card space-y-3 p-5" role="status">
        <h2 className="section-title">{ui("Thanks, it&rsquo;s sent")}</h2>
        <p className="text-gray-600">{ui("Your feedback has been sent to the team.")}</p>
        <button className="btn-secondary" onClick={() => setThanks(false)}>{ui("Send another")}</button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="card space-y-5 p-5">
      <fieldset>
        <legend className="section-title">{ui("What kind of feedback?")}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {KINDS.map((k) => (
            <button key={k.value} type="button" aria-pressed={kind === k.value}
              onClick={() => setKind(k.value)} className={`chip ${kind === k.value ? "chip-on" : ""}`}>
              {ui(k.label)}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="block text-sm font-medium">{ui("Which part of the site? (optional)")}<select value={page} onChange={(e) => setPage(e.target.value)} className="input">
          <option value="">{ui("Not sure")}</option>
          {PAGES.map((p) => <option key={p} value={p}>{ui(p)}</option>)}
        </select>
      </label>

      <label className="block text-sm font-medium">{ui("Your message")}<textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={5} maxLength={2000}
          placeholder={ui(KINDS.find((k) => k.value === kind)!.hint)} className="input resize-y" />
        <span className="mt-1 block text-right text-xs text-gray-400">{message.length}/2000</span>
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={sending} className="btn-primary">{sending ? ui("Sending…") : ui("Send feedback")}</button>
        <span className="muted">{ui("Only administrators can read your feedback.")}</span>
      </div>
      {error && <p role="alert" className="text-danger">{ui(error)}</p>}
    </form>
  );
}
