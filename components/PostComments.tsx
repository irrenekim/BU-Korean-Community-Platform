"use client";

import { useLanguage } from "@/components/LanguageProvider";

import { useEffect, useState, type FormEvent } from "react";
import { useSupabase } from "@/lib/supabase/client";
import Avatar from "./Avatar";
import Icon from "./icons";
import { timeAgo } from "@/lib/format";

type Comment = {
  id: number;
  author_id: string;
  author_name: string | null;
  body: string;
  created_at: string;
  is_private?: boolean;
};

export default function PostComments({ postId, userId, authorName, postAuthorId, postAuthorName }: {
  postId: number;
  userId: string;
  authorName: string;
  postAuthorId: string;
  postAuthorName: string | null;
}) {
  const { t: ui, language, locale } = useLanguage();
  const supabase = useSupabase();
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<Comment[]>();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [limit, setLimit] = useState(20);
  const [total, setTotal] = useState(0);
  const [isPrivate, setIsPrivate] = useState(false);
  // False until the private-comments database file has been run in Supabase.
  const [privateReady, setPrivateReady] = useState(true);
  const ownPost = postAuthorId === userId;
  const posterName = postAuthorName || ui("the poster");

  useEffect(() => {
    if (!open) return;
    const abort = new AbortController();
    async function load() {
      try {
        const query = (columns: string) => supabase.from("comments")
          .select(columns, { count: "exact" })
          .eq("post_id", postId).order("created_at").order("id")
          .limit(limit).abortSignal(abort.signal);
        let { data, count, error } = await query("id,author_id,author_name,body,created_at,is_private");
        if (error?.code === "42703") {
          // No is_private column yet: load comments the old way and hide the choice.
          ({ data, count, error } = await query("id,author_id,author_name,body,created_at"));
          if (!abort.signal.aborted) setPrivateReady(false);
        }
        if (error) throw error;
        if (abort.signal.aborted) return;
        setComments((data ?? []) as unknown as Comment[]);
        setTotal(count ?? 0);
        setLoadError(false);
      } catch {
        if (!abort.signal.aborted) setLoadError(true);
      }
    }
    void load();
    return () => abort.abort();
  }, [supabase, postId, open, revision, limit]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (!body) {
      setError("Enter a comment.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { error } = await supabase.from("comments")
        .insert({ post_id: postId, body, author_name: authorName, ...(isPrivate && !ownPost ? { is_private: true } : {}) })
        .select("id").single();
      if (error) throw error;
      setDraft("");
      setLimit((value) => Math.max(value, total + 1));
      setRevision((value) => value + 1);
    } catch {
      setError("Could not post your comment. Your text has been kept so you can retry.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(commentId: number) {
    setBusy(true);
    setError("");
    try {
      const { error } = await supabase.from("comments").delete()
        .eq("id", commentId).eq("post_id", postId).eq("author_id", userId)
        .select("id").single();
      if (error) throw error;
      setComments((current) => current?.filter((comment) => comment.id !== commentId));
      setRevision((value) => value + 1);
    } catch {
      setError("Could not delete your comment. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-2">
      <button type="button" aria-expanded={open} aria-controls={`comments-${postId}`}
        className="-ml-2 inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-sm font-medium text-gray-500 hover:bg-gray-100 hover:text-ink"
        onClick={() => setOpen(!open)}>
        <Icon name="comment" className="h-[18px] w-[18px]" />
        {open ? ui("Hide comments") : total ? ui("{0} comments", {0: total}) : ui("Comment")}
      </button>
      {open && (
        <section id={`comments-${postId}`} aria-label={ui("Comments")} className="mt-4 space-y-4">
          {loadError ? (
            <p role="alert">{ui("Could not load comments.")}{" "}
              <button type="button" className="underline" onClick={() => setRevision((value) => value + 1)}>{ui("Retry")}</button>
            </p>
          ) : !comments ? <p role="status">{ui("Loading comments…")}</p> : (
            <>
              {comments.length === 0 && <p className="text-sm text-gray-500">{ui("No comments yet.")}</p>}
              <ul className="space-y-3">
                {comments.map((comment) => (
                  <li key={comment.id} className="flex gap-3">
                    <Avatar name={comment.author_name} size="sm" />
                    <div className={`min-w-0 flex-1 rounded-xl px-3 py-2 ${comment.is_private ? "border border-dashed border-gray-300 bg-gray-50" : "bg-gray-50"}`}>
                      <p className="text-xs text-gray-500">
                        <span className="font-medium text-gray-800">{comment.author_name || ui("BU student")}</span> ·{" "}
                        <time dateTime={comment.created_at} title={new Date(comment.created_at).toLocaleString(locale)}>
                          {timeAgo(comment.created_at, language)}
                        </time>
                        {comment.is_private && (
                          <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-gray-200 px-1.5 py-px text-[11px] font-semibold text-gray-700"
                            title={comment.author_id === userId ? ui("Only you and {0} can see this.", {0: posterName}) : ui("Only you and {0} can see this.", {0: comment.author_name || ui("BU student")})}>
                            <Icon name="lock" className="h-3 w-3" />{ui("Private")}
                          </span>
                        )}
                        {comment.author_id === userId && (
                          <button type="button" disabled={busy} onClick={() => void remove(comment.id)}
                            className="ml-2 text-brand hover:underline disabled:opacity-40">{ui("Delete")}</button>
                        )}
                      </p>
                      <p className="mt-0.5 break-words whitespace-pre-wrap text-sm">{comment.body}</p>
                    </div>
                  </li>
                ))}
              </ul>
              {comments.length < total && (
                <button type="button" className="underline" onClick={() => setLimit((value) => value + 20)}>{ui("Load more comments")}</button>
              )}
            </>
          )}
          <form onSubmit={submit}>
            <label htmlFor={`comment-draft-${postId}`} className="sr-only">{ui("Add a comment")}</label>
            <textarea id={`comment-draft-${postId}`} required maxLength={5000}
              value={draft} disabled={busy} onChange={(event) => setDraft(event.target.value)}
              rows={2} placeholder={ui("Write a comment…")} className="input" />
            <div className="mt-2 flex flex-wrap items-center gap-3">
              {privateReady && !ownPost && (
                <div role="radiogroup" aria-label={ui("Who can see this comment")} className="inline-flex rounded-full bg-gray-100 p-1">
                  {([[false, "Public", "globe"], [true, "Private", "lock"]] as const).map(([value, label, icon]) => (
                    <button key={label} type="button" role="radio" aria-checked={isPrivate === value} onClick={() => setIsPrivate(value)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold transition ${
                        isPrivate === value ? "bg-white text-ink shadow-sm" : "text-gray-500 hover:text-ink"}`}>
                      <Icon name={icon} className="h-3.5 w-3.5" />{ui(label)}
                    </button>
                  ))}
                </div>
              )}
              <button type="submit" disabled={busy} className="btn-primary">
                {busy ? ui("Saving…") : isPrivate && !ownPost ? ui("Send privately") : ui("Post comment")}
              </button>
            </div>
            {privateReady && !ownPost && (
              <p className="mt-1.5 text-xs text-gray-500">
                {isPrivate ? ui("Only you and {0} will see this comment.", {0: posterName}) : ui("Everyone can see this comment.")}
              </p>
            )}
          </form>
          {error && <p role="alert" className="text-sm text-brand">{ui(error)}</p>}
        </section>
      )}
    </div>
  );
}
