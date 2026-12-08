"use client";

import { useLanguage } from "@/components/LanguageProvider";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useSupabase } from "@/lib/supabase/client";
import Avatar from "./Avatar";
import { PersonButton } from "./PersonCard";
import Icon from "./icons";
import { timeAgo } from "@/lib/format";

type Comment = {
  id: number;
  author_id: string;
  author_name: string | null;
  body: string;
  created_at: string;
  is_private?: boolean;
  parent_id?: number | null;
  recipient_id?: string | null;
  reply_to_name?: string | null;
};

// Who a reply under `comment` would be for (the database works this out the same way).
function replyTarget(comment: Comment, userId: string) {
  return comment.author_id === userId
    ? { id: comment.recipient_id ?? null, name: comment.reply_to_name ?? null }
    : { id: comment.author_id, name: comment.author_name };
}

type ReplyState = { rootId: number; toName: string; canPrivate: boolean; locked: boolean };

// What the database supports so far (newer files may not have been run in Supabase yet).
type Features = "replies" | "private" | "basic";
const COLUMNS: Record<Features, string> = {
  replies: "id,author_id,author_name,body,created_at,is_private,parent_id,recipient_id,reply_to_name",
  private: "id,author_id,author_name,body,created_at,is_private",
  basic: "id,author_id,author_name,body,created_at",
};

export default function PostComments({ postId, userId, authorName, postAuthorId, postAuthorName, actions }: {
  postId: number;
  userId: string;
  authorName: string;
  postAuthorId: string;
  postAuthorName: string | null;
  actions?: ReactNode;  // more buttons next to "Comment", e.g. "Message"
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
  const [limit, setLimit] = useState(50);
  const [total, setTotal] = useState(0);
  const [isPrivate, setIsPrivate] = useState(false);
  const [features, setFeatures] = useState<Features>("replies");
  const [reply, setReply] = useState<ReplyState | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [replyPrivate, setReplyPrivate] = useState(false);
  const ownPost = postAuthorId === userId;
  const posterName = postAuthorName || ui("the poster");
  const privateReady = features !== "basic";

  useEffect(() => {
    if (!open) return;
    const abort = new AbortController();
    async function load() {
      try {
        const query = (columns: string) => supabase.from("comments")
          .select(columns, { count: "exact" })
          .eq("post_id", postId).order("created_at").order("id")
          .limit(limit).abortSignal(abort.signal);
        let level: Features = "replies";
        let { data, count, error } = await query(COLUMNS.replies);
        // Missing columns (42703): fall back to what the database has.
        if (error?.code === "42703") { level = "private"; ({ data, count, error } = await query(COLUMNS.private)); }
        if (error?.code === "42703") { level = "basic"; ({ data, count, error } = await query(COLUMNS.basic)); }
        if (error) throw error;
        if (abort.signal.aborted) return;
        setFeatures(level);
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

  async function send(body: string, options: { parentId?: number; isPrivate: boolean }) {
    const { error } = await supabase.from("comments")
      .insert({
        post_id: postId, body, author_name: authorName,
        ...(options.isPrivate ? { is_private: true } : {}),
        ...(options.parentId ? { parent_id: options.parentId } : {}),
      })
      .select("id").single();
    if (error) throw error;
    setLimit((value) => Math.max(value, total + 1));
    setRevision((value) => value + 1);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (!body) return setError("Enter a comment.");
    setBusy(true);
    setError("");
    try {
      await send(body, { isPrivate: isPrivate && !ownPost && privateReady });
      setDraft("");
    } catch {
      setError("Could not post your comment. Your text has been kept so you can retry.");
    } finally {
      setBusy(false);
    }
  }

  async function submitReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reply) return;
    const body = replyDraft.trim();
    if (!body) return setError("Enter a reply.");
    setBusy(true);
    setError("");
    try {
      await send(body, { parentId: reply.rootId, isPrivate: reply.locked || (reply.canPrivate && replyPrivate) });
      setReplyDraft("");
      setReply(null);
    } catch {
      setError("Could not post your reply. Your text has been kept so you can retry.");
    } finally {
      setBusy(false);
    }
  }

  function startReply(comment: Comment) {
    const target = replyTarget(comment, userId);
    const canPrivate = Boolean(target.id && target.id !== userId);
    setReply({
      rootId: comment.parent_id ?? comment.id,
      toName: target.name || ui("BU student"),
      canPrivate,
      locked: Boolean(comment.is_private),
    });
    setReplyPrivate(Boolean(comment.is_private));
    setError("");
  }

  async function remove(comment: Comment, replyCount: number) {
    if (replyCount > 0 && !confirm(ui("Delete your comment and the {0} replies under it?", { 0: replyCount }))) return;
    setBusy(true);
    setError("");
    try {
      const { error } = await supabase.from("comments").delete()
        .eq("id", comment.id).eq("post_id", postId).eq("author_id", userId)
        .select("id").single();
      if (error) throw error;
      setComments((current) => current?.filter((c) => c.id !== comment.id && c.parent_id !== comment.id));
      if (reply?.rootId === comment.id) setReply(null);
      setRevision((value) => value + 1);
    } catch {
      setError("Could not delete your comment. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  // Threads: first-level comments, each with its replies underneath.
  const loaded = comments ?? [];
  const ids = new Set(loaded.map((c) => c.id));
  const roots = loaded.filter((c) => !c.parent_id || !ids.has(c.parent_id));
  const repliesOf = (id: number) => loaded.filter((c) => c.parent_id === id);

  function privateLabel(comment: Comment) {
    const other = comment.author_id === userId ? (comment.reply_to_name || posterName) : (comment.author_name || ui("BU student"));
    return ui("Only you and {0} can see this.", { 0: other });
  }

  function renderComment(comment: Comment, root: Comment, replyCount: number) {
    const isReply = comment.id !== root.id;
    const showTo = isReply && comment.reply_to_name && comment.reply_to_name !== root.author_name;
    return (
      <div className="flex gap-3">
        <PersonButton userId={comment.author_id} name={comment.author_name} className="shrink-0 self-start rounded-full">
          <Avatar name={comment.author_name} userId={comment.author_id} size="sm" />
        </PersonButton>
        <div className="min-w-0 flex-1">
          <div className={`rounded-xl px-3 py-2 ${comment.is_private ? "border border-dashed border-gray-300 bg-gray-50" : "bg-gray-50"}`}>
            <p className="text-xs text-gray-500">
              <PersonButton userId={comment.author_id} name={comment.author_name} className="font-medium text-gray-800 hover:underline">{comment.author_name || ui("BU student")}</PersonButton>
              {showTo && <span className="text-gray-500"> → {comment.reply_to_name}</span>}
              {" · "}
              <time dateTime={comment.created_at} title={new Date(comment.created_at).toLocaleString(locale)}>
                {timeAgo(comment.created_at, language)}
              </time>
              {comment.is_private && (
                <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-gray-200 px-1.5 py-px text-[11px] font-semibold text-gray-700"
                  title={privateLabel(comment)}>
                  <Icon name="lock" className="h-3 w-3" />{ui("Private")}
                </span>
              )}
            </p>
            <p className="mt-0.5 break-words whitespace-pre-wrap text-sm">{comment.body}</p>
          </div>
          <div className="mt-1 flex gap-3 px-1 text-xs font-semibold text-gray-500">
            {features === "replies" && (
              <button type="button" onClick={() => startReply(comment)} className="hover:text-ink">{ui("Reply")}</button>
            )}
            {comment.author_id === userId && (
              <button type="button" disabled={busy} onClick={() => void remove(comment, replyCount)}
                className="hover:text-danger disabled:opacity-40">{ui("Delete")}</button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-2">
      <div className="-ml-2 flex flex-wrap items-center gap-1">
        <button type="button" aria-expanded={open} aria-controls={`comments-${postId}`}
          className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-sm font-medium text-gray-500 hover:bg-gray-100 hover:text-ink"
          onClick={() => setOpen(!open)}>
          <Icon name="comment" className="h-[18px] w-[18px]" />
          {open ? ui("Hide comments") : total ? ui("{0} comments", {0: total}) : ui("Comment")}
        </button>
        {actions}
      </div>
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
                {roots.map((root) => {
                  const replies = repliesOf(root.id);
                  return (
                    <li key={root.id} className="space-y-2">
                      {renderComment(root, root, replies.length)}
                      {(replies.length > 0 || reply?.rootId === root.id) && (
                        <ul className="ml-9 space-y-2 border-l-2 border-gray-100 pl-3">
                          {replies.map((r) => <li key={r.id}>{renderComment(r, root, 0)}</li>)}
                          {reply?.rootId === root.id && (
                            <li>
                              <form onSubmit={submitReply} className="space-y-2">
                                <div className="flex items-center justify-between gap-2 text-xs text-gray-500">
                                  <span>{ui("Replying to {0}", { 0: reply.toName })}</span>
                                  <button type="button" onClick={() => setReply(null)} className="font-semibold hover:text-ink">{ui("Cancel")}</button>
                                </div>
                                <label htmlFor={`reply-draft-${postId}`} className="sr-only">{ui("Write a reply")}</label>
                                <textarea id={`reply-draft-${postId}`} autoFocus required maxLength={5000} rows={2}
                                  value={replyDraft} disabled={busy} onChange={(event) => setReplyDraft(event.target.value)}
                                  placeholder={ui("Write a reply…")} className="input mt-0 text-sm" />
                                <div className="flex flex-wrap items-center gap-3">
                                  {reply.canPrivate && !reply.locked && (
                                    <PrivacyToggle value={replyPrivate} onChange={setReplyPrivate} label={ui("Who can see this reply")} />
                                  )}
                                  <button type="submit" disabled={busy} className="btn-primary px-4 py-1.5 text-sm">
                                    {busy ? ui("Saving…") : (reply.locked || (reply.canPrivate && replyPrivate)) ? ui("Reply privately") : ui("Reply")}
                                  </button>
                                </div>
                                <p className="text-xs text-gray-500">
                                  {reply.locked ? ui("Replies to a private comment stay private: only you and {0} will see it.", { 0: reply.toName })
                                    : reply.canPrivate && replyPrivate ? ui("Only you and {0} will see this reply.", { 0: reply.toName })
                                    : ui("Everyone can see this reply.")}
                                </p>
                              </form>
                            </li>
                          )}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
              {comments.length < total && (
                <button type="button" className="underline" onClick={() => setLimit((value) => value + 50)}>{ui("Load more comments")}</button>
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
                <PrivacyToggle value={isPrivate} onChange={setIsPrivate} label={ui("Who can see this comment")} />
              )}
              <button type="submit" disabled={busy} className="btn-primary">
                {busy ? ui("Saving…") : isPrivate && !ownPost && privateReady ? ui("Send privately") : ui("Post comment")}
              </button>
            </div>
            {privateReady && !ownPost && (
              <p className="mt-1.5 text-xs text-gray-500">
                {isPrivate ? ui("Only you and {0} will see this comment.", {0: posterName}) : ui("Everyone can see this comment.")}
              </p>
            )}
          </form>
          {error && <p role="alert" className="text-sm text-danger">{ui(error)}</p>}
        </section>
      )}
    </div>
  );
}

function PrivacyToggle({ value, onChange, label }: { value: boolean; onChange: (value: boolean) => void; label: string }) {
  const { t: ui } = useLanguage();
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-full bg-gray-100 p-1">
      {([[false, "Public", "globe"], [true, "Private", "lock"]] as const).map(([option, text, icon]) => (
        <button key={text} type="button" role="radio" aria-checked={value === option} onClick={() => onChange(option)}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold transition ${
            value === option ? "bg-white text-ink shadow-sm" : "text-gray-500 hover:text-ink"}`}>
          <Icon name={icon} className="h-3.5 w-3.5" />{ui(text)}
        </button>
      ))}
    </div>
  );
}
