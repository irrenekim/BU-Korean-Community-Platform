"use client";

import { useState, type FormEvent } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import Avatar from "@/components/Avatar";
import Icon from "@/components/icons";
import { timeAgo } from "@/lib/format";
import type { DemoComment, DemoPost } from "@/lib/tryDemo";
import { isoMinutesAgo, useTry } from "./TryState";

// Comments and replies on a practice post: public or private, like the real site.
export default function TryComments({ post }: { post: DemoPost }) {
  const { t: ui, language } = useLanguage();
  const demo = useTry();
  const [open, setOpen] = useState(post.comments.length > 0 && post.id === 1);
  const [draft, setDraft] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [reply, setReply] = useState<{ rootId: number; to: string | null; locked: boolean } | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [replyPrivate, setReplyPrivate] = useState(false);
  const ownPost = post.author === null;
  const name = (who: string | null | undefined) => (who == null ? ui("You") : who);

  const roots = post.comments.filter((c) => !c.parentId);
  const repliesOf = (id: number) => post.comments.filter((c) => c.parentId === id);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft.trim()) return;
    demo.addComment(post.id, draft.trim(), { isPrivate: isPrivate && !ownPost, to: post.author });
    setDraft("");
  }

  function submitReply(event: FormEvent) {
    event.preventDefault();
    if (!reply || !replyDraft.trim()) return;
    demo.addComment(post.id, replyDraft.trim(), { parentId: reply.rootId, isPrivate: reply.locked || replyPrivate, to: reply.to });
    setReplyDraft("");
    setReply(null);
  }

  function startReply(comment: DemoComment) {
    // Replying under your own comment goes to whoever that comment was for.
    const to = comment.author === null ? (comment.to ?? post.author) : comment.author;
    setReply({ rootId: comment.parentId ?? comment.id, to, locked: Boolean(comment.isPrivate) });
    setReplyPrivate(Boolean(comment.isPrivate));
  }

  function row(comment: DemoComment) {
    return (
      <div className="flex gap-3">
        <Avatar name={name(comment.author)} size="sm" />
        <div className="min-w-0 flex-1">
          <div className={`rounded-xl px-3 py-2 ${comment.isPrivate ? "border border-dashed border-gray-300 bg-gray-50" : "bg-gray-50"}`}>
            <p className="text-xs text-gray-500">
              <span className="font-medium text-gray-800">{name(comment.author)}</span>
              {comment.parentId && comment.to !== undefined && <span> → {name(comment.to)}</span>}
              {" · "}{timeAgo(isoMinutesAgo(comment.minutesAgo), language)}
              {comment.isPrivate && (
                <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-gray-200 px-1.5 py-px text-[11px] font-semibold text-gray-700"
                  title={ui("Only you and {0} can see this.", { 0: comment.author === null ? name(comment.to ?? post.author) : name(comment.author) })}>
                  <Icon name="lock" className="h-3 w-3" />{ui("Private")}
                </span>
              )}
            </p>
            <p className="mt-0.5 whitespace-pre-wrap break-words text-sm">{comment.body}</p>
          </div>
          <div className="mt-1 flex gap-3 px-1 text-xs font-semibold text-gray-500">
            <button type="button" onClick={() => startReply(comment)} className="hover:text-ink">{ui("Reply")}</button>
            {comment.author === null && (
              <button type="button" onClick={() => demo.deleteComment(post.id, comment.id)} className="hover:text-danger">{ui("Delete")}</button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const canReplyPrivately = reply && reply.to !== null;

  return (
    <div className="mt-2">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className="-ml-2 inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-sm font-medium text-gray-500 hover:bg-gray-100 hover:text-ink">
        <Icon name="comment" className="h-[18px] w-[18px]" />
        {open ? ui("Hide comments") : post.comments.length ? ui("{0} comments", { 0: post.comments.length }) : ui("Comment")}
      </button>
      {open && (
        <section className="mt-4 space-y-4" aria-label={ui("Comments")}>
          {roots.length === 0 && <p className="text-sm text-gray-500">{ui("No comments yet.")}</p>}
          <ul className="space-y-3">
            {roots.map((root) => (
              <li key={root.id} className="space-y-2">
                {row(root)}
                {(repliesOf(root.id).length > 0 || reply?.rootId === root.id) && (
                  <ul className="ml-9 space-y-2 border-l-2 border-gray-100 pl-3">
                    {repliesOf(root.id).map((r) => <li key={r.id}>{row(r)}</li>)}
                    {reply?.rootId === root.id && (
                      <li>
                        <form onSubmit={submitReply} className="space-y-2">
                          <div className="flex justify-between text-xs text-gray-500">
                            <span>{ui("Replying to {0}", { 0: name(reply.to) })}</span>
                            <button type="button" onClick={() => setReply(null)} className="font-semibold hover:text-ink">{ui("Cancel")}</button>
                          </div>
                          <textarea autoFocus required rows={2} value={replyDraft} onChange={(e) => setReplyDraft(e.target.value)}
                            placeholder={ui("Write a reply…")} aria-label={ui("Write a reply")} className="input mt-0 text-sm" />
                          <div className="flex flex-wrap items-center gap-3">
                            {canReplyPrivately && !reply.locked && <PrivacyToggle value={replyPrivate} onChange={setReplyPrivate} />}
                            <button type="submit" className="btn-primary px-4 py-1.5 text-sm">{reply.locked || replyPrivate ? ui("Reply privately") : ui("Reply")}</button>
                          </div>
                          <p className="text-xs text-gray-500">
                            {reply.locked ? ui("Replies to a private comment stay private: only you and {0} will see it.", { 0: name(reply.to) })
                              : replyPrivate ? ui("Only you and {0} will see this reply.", { 0: name(reply.to) })
                              : ui("Everyone can see this reply.")}
                          </p>
                        </form>
                      </li>
                    )}
                  </ul>
                )}
              </li>
            ))}
          </ul>
          <form onSubmit={submit}>
            <textarea required rows={2} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={ui("Write a comment…")}
              aria-label={ui("Add a comment")} className="input" />
            <div className="mt-2 flex flex-wrap items-center gap-3">
              {!ownPost && <PrivacyToggle value={isPrivate} onChange={setIsPrivate} />}
              <button type="submit" className="btn-primary">{isPrivate && !ownPost ? ui("Send privately") : ui("Post comment")}</button>
            </div>
            {!ownPost && (
              <p className="mt-1.5 text-xs text-gray-500">
                {isPrivate ? ui("Only you and {0} will see this comment.", { 0: name(post.author) }) : ui("Everyone can see this comment.")}
              </p>
            )}
          </form>
        </section>
      )}
    </div>
  );
}

export function PrivacyToggle({ value, onChange }: { value: boolean; onChange: (value: boolean) => void }) {
  const { t: ui } = useLanguage();
  return (
    <div role="radiogroup" aria-label={ui("Who can see this comment")} className="inline-flex rounded-full bg-gray-100 p-1">
      {([[false, "Public", "globe"], [true, "Private", "lock"]] as const).map(([option, label, icon]) => (
        <button key={label} type="button" role="radio" aria-checked={value === option} onClick={() => onChange(option)}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold transition ${value === option ? "bg-white text-ink shadow-sm" : "text-gray-500 hover:text-ink"}`}>
          <Icon name={icon} className="h-3.5 w-3.5" />{ui(label)}
        </button>
      ))}
    </div>
  );
}
