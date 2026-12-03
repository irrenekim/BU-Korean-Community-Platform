"use client";

import { useLanguage } from "@/components/LanguageProvider";

import { SignInButton, useSession } from "@clerk/nextjs";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useSupabase } from "@/lib/supabase/client";
import { timeAgo } from "@/lib/format";
import { FEEDBACK_STATUS, KINDS, type FeedbackItem, type Kind } from "@/lib/feedback";

const PAGES = ["Home", "Academics", "Sports", "Housing", "Plans", "My settings", "Signing in", "Whole site"];

const FILTERS: { value: "all" | Kind; label: string }[] = [
  { value: "all", label: "All" },
  { value: "bug", label: "Broken" },
  { value: "idea", label: "Ideas" },
  { value: "other", label: "Other" },
];

// /feedback?from=/sports pre-picks "Sports"
function pageFromPath(path: string | null) {
  if (!path) return "";
  const first = path.split("/")[1] ?? "";
  if (first === "") return "Home";
  if (first === "settings") return "My settings";
  return PAGES.find((p) => p.toLowerCase() === first.toLowerCase()) ?? "";
}

export default function FeedbackForm() {
  const { t: ui, language } = useLanguage();
  const { isLoaded, session } = useSession();
  const supabase = useSupabase();
  const from = useSearchParams().get("from");
  const [items, setItems] = useState<FeedbackItem[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [filter, setFilter] = useState<"all" | Kind>("all");
  const [reloadKey, setReloadKey] = useState(0);

  // Feedback is private: you only see what you sent.
  const signedIn = Boolean(session);
  useEffect(() => {
    if (!signedIn) return;
    let ignore = false;
    supabase
      .from("feedback")
      .select("id,author_name,kind,page,message,status,created_at")
      .order("created_at", { ascending: false })
      .limit(100)
      .then(({ data, error }) => {
        if (ignore) return;
        if (error) setLoadError("Feedback isn't set up yet. Run the feedback database file in Supabase.");
        else setItems(data as FeedbackItem[]);
      });
    return () => { ignore = true; };
  }, [supabase, reloadKey, signedIn]);

  const firstName =
    session?.user.firstName?.trim() || session?.user.fullName?.trim().split(" ")[0] || "BU student";
  const shown = (items ?? []).filter((item) => filter === "all" || item.kind === filter);

  return (
    <>
      {!isLoaded ? <p role="status">{ui("Loading…")}</p> : session ? (
        <Form initialPage={pageFromPath(from)} authorName={firstName} onSent={() => setReloadKey((k) => k + 1)} />
      ) : (
        <div className="card flex flex-wrap items-center justify-between gap-3 p-5">
          <p className="text-gray-700">{ui("Log in to send feedback and see what you’ve sent.")}</p>
          <SignInButton mode="modal"><button className="btn-primary">{ui("Log in")}</button></SignInButton>
        </div>
      )}

      {session && <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="section-title">{ui("What you’ve sent")}{items ? ` (${items.length})` : ""}</h2>
            <p className="muted">{ui("Only you and the team can see your feedback.")}</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <button key={f.value} type="button" aria-pressed={filter === f.value} onClick={() => setFilter(f.value)}
                className={`chip px-3 py-1 text-xs ${filter === f.value ? "chip-on" : ""}`}>{ui(f.label)}</button>
            ))}
          </div>
        </div>
        {loadError ? <p role="alert" className="text-brand">{ui(loadError)}</p>
          : !items ? <p role="status" className="muted">{ui("Loading…")}</p>
          : shown.length === 0 ? (
            <p className="card p-5 text-gray-600">{items.length === 0 ? ui("You haven’t sent any feedback yet.") : ui("Nothing in this group yet.")}</p>
          ) : (
            <ul className="space-y-2">
              {shown.map((item) => (
                <li key={item.id} className="card flex gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                      <span className="text-gray-500">{timeAgo(item.created_at, language)}</span>
                      <span className={`ml-auto rounded-full px-2 py-0.5 text-xs font-semibold ${FEEDBACK_STATUS[item.status].className}`}>{ui(FEEDBACK_STATUS[item.status].label)}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      <span className="tag">{ui(KINDS.find((k) => k.value === item.kind)?.label)}</span>
                      {item.page && <span className="tag bg-gray-100 text-gray-600">{ui(item.page)}</span>}
                    </div>
                    <p className="mt-2 whitespace-pre-wrap break-words text-[15px] text-gray-800">{item.message}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
      </section>}
    </>
  );
}

function Form({ initialPage, authorName, onSent }: { initialPage: string; authorName: string; onSent: () => void }) {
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
    onSent();
  }

  if (thanks) {
    return (
      <div className="card space-y-3 p-5" role="status">
        <h2 className="section-title">{ui("Thanks, it&rsquo;s sent")}</h2>
        <p className="text-gray-600">{ui("It&rsquo;s at the top of the list below. The team will mark it when they&rsquo;ve seen or fixed it.")}</p>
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
        <span className="muted">{ui("Everyone can see it, posted as ")}{authorName}.</span>
      </div>
      {error && <p role="alert" className="text-brand">{ui(error)}</p>}
    </form>
  );
}
