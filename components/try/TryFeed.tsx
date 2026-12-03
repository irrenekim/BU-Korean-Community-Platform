"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import Avatar from "@/components/Avatar";
import Icon from "@/components/icons";
import { REASONS } from "@/components/ReportButton";
import { categories, type CategorySlug } from "@/lib/categories";
import { dDay, shortWhen, timeAgo } from "@/lib/format";
import { FILTERS, TAG_CHOICES, type DemoEvent, type DemoPost } from "@/lib/tryDemo";
import TryComments from "./TryComments";
import { ME, eventIso, isoMinutesAgo, useTry } from "./TryState";

// Academics, Sports or Housing in the practice page: filters, follow, write, report, comment.
export default function TryFeed({ slug }: { slug: CategorySlug }) {
  const { t: ui } = useLanguage();
  const demo = useTry();
  const [filter, setFilter] = useState("");
  const [editor, setEditor] = useState<DemoPost | "new" | null>(null);
  const [notice, setNotice] = useState("");
  const category = categories.find((c) => c.slug === slug)!;
  const following = demo.follows.some((f) => f.category === slug && f.filter === filter);

  const posts = demo.posts.filter((p) => p.category === slug && !p.reported && (!filter || p.tag.startsWith(filter) || p.tag.includes(filter)));

  // Coming from "View post": scroll to it and flash it.
  useEffect(() => {
    if (!demo.focusPost) return;
    const element = document.getElementById(`try-post-${demo.focusPost}`);
    element?.scrollIntoView({ behavior: "smooth", block: "center" });
    const timer = window.setTimeout(() => demo.setFocusPost(null), 2500);
    return () => window.clearTimeout(timer);
  }, [demo]);

  return (
    <div className="space-y-5">
      <header className="flex items-start gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white text-brand ring-1 ring-gray-200"><Icon name={slug} className="h-6 w-6" /></span>
        <div>
          <h1 className="text-[28px] font-extrabold leading-tight tracking-tight">{ui(category.label)}</h1>
          <p className="muted">{ui(category.description)}</p>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        {["", ...FILTERS[slug]].map((f) => (
          <button key={f || "all"} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={`chip ${filter === f ? "chip-on" : ""}`}>
            {f ? ui(f) : ui("All")}
          </button>
        ))}
        {filter && (
          <button type="button" aria-pressed={following} onClick={() => demo.toggleFollow(slug, filter)}
            className={`ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ring-1 ${following ? "bg-brand-soft text-brand-dark ring-transparent" : "bg-white ring-gray-200 hover:ring-gray-300"}`}>
            <Icon name="bell" className="h-4 w-4" />{following ? ui("Following") : ui("Follow {0}", { 0: ui(filter) })}
          </button>
        )}
      </div>
      {following && <p className="-mt-2 text-sm text-gray-500">{ui("On the real site, you’d get an email when someone posts in {0}.", { 0: ui(filter) })}</p>}

      {slug === "sports" && <Games />}

      {editor ? (
        <PostEditor slug={slug} post={editor === "new" ? null : editor} onDone={(text) => { setEditor(null); if (text) setNotice(text); }} />
      ) : (
        <button type="button" onClick={() => { setEditor("new"); setNotice(""); }} className="card flex w-full items-center gap-3 p-4 text-left hover:ring-gray-300">
          <Avatar name={ui("You")} />
          <span className="flex-1 rounded-full bg-gray-100 px-4 py-2.5 text-gray-500">{ui("Share something with {0}…", { 0: ui(category.label) })}</span>
          <span className="flex items-center gap-1 font-semibold"><Icon name="write" className="h-4 w-4" />{ui("Post")}</span>
        </button>
      )}
      {notice && <p role="status" className="card px-4 py-3 text-sm text-gray-700">{ui(notice)}</p>}

      <section aria-label={ui("Posts")}>
        <div className="mb-2 flex items-baseline justify-between px-1">
          <h2 className="section-title">{filter ? ui("Posts in {0}", { 0: ui(filter) }) : ui("Latest")}</h2>
          <span className="muted">{ui("{0} posts", { 0: posts.length })}</span>
        </div>
        {posts.length === 0 ? (
          <div className="card px-6 py-10 text-center">
            <p className="font-semibold">{ui("Nothing here yet")}</p>
            <p className="muted mt-1">{ui("Write the first post. It shows up here right away.")}</p>
          </div>
        ) : (
          <ul className="card divide-y divide-gray-100 overflow-hidden">
            {posts.map((post) => (
              <li key={post.id} id={`try-post-${post.id}`} className={`transition-colors duration-700 ${demo.focusPost === post.id ? "bg-brand-soft" : ""}`}>
                <PostRow post={post} onEdit={() => setEditor(post)} onReported={() => setNotice("Thanks for reporting. We've hidden that post for you, and the team will review it.")} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function PostRow({ post, onEdit, onReported }: { post: DemoPost; onEdit: () => void; onReported: () => void }) {
  const { t: ui, language } = useLanguage();
  const demo = useTry();
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("");
  const mine = post.author === null;
  const author = mine ? ui("You") : post.author;

  return (
    <article className="flex gap-3 px-4 py-4 sm:px-5">
      <Avatar name={author} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="min-w-0 truncate text-sm"><span className="font-bold">{author}</span>
            <span className="ml-2 text-gray-500">{timeAgo(isoMinutesAgo(post.minutesAgo), language)}</span></p>
          {mine ? (
            <span className="ml-auto flex gap-3 text-sm font-medium text-gray-500">
              <button type="button" onClick={onEdit} className="hover:text-ink">{ui("Edit")}</button>
              <button type="button" onClick={() => demo.deletePost(post.id)} className="hover:text-brand">{ui("Delete")}</button>
            </span>
          ) : !reporting && (
            <button type="button" onClick={() => setReporting(true)} className="ml-auto text-sm font-medium text-gray-400 hover:text-brand">{ui("Report")}</button>
          )}
        </div>
        <p className="mt-1"><span className="tag">{post.tag}</span></p>
        <h3 className="mt-2 break-words text-[17px] font-bold leading-snug">{post.title}</h3>
        <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-relaxed text-gray-700">{post.body}</p>
        {reporting && (
          <div className="mt-3 rounded-2xl bg-gray-50 p-4 ring-1 ring-gray-200" role="group" aria-label={ui("Report this post")}>
            <p className="text-sm font-bold">{ui("Why are you reporting this post?")}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {REASONS.map((r) => (
                <button key={r.value} type="button" aria-pressed={reason === r.value} onClick={() => setReason(r.value)}
                  className={`chip px-3 py-1 text-sm ${reason === r.value ? "chip-on" : ""}`}>{ui(r.label)}</button>
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              <button type="button" disabled={!reason} onClick={() => { demo.report(post.id, reason); onReported(); }} className="btn-primary px-4 py-1.5 text-sm">{ui("Send report")}</button>
              <button type="button" onClick={() => { setReporting(false); setReason(""); }} className="btn-secondary px-4 py-1.5 text-sm">{ui("Cancel")}</button>
            </div>
          </div>
        )}
        <TryComments post={post} />
      </div>
    </article>
  );
}

function PostEditor({ slug, post, onDone }: { slug: CategorySlug; post: DemoPost | null; onDone: (notice?: string) => void }) {
  const { t: ui } = useLanguage();
  const demo = useTry();
  const [tag, setTag] = useState(post?.tag ?? TAG_CHOICES[slug][0]);
  const [title, setTitle] = useState(post?.title ?? "");
  const [body, setBody] = useState(post?.body ?? "");

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || !body.trim()) return;
    if (post) demo.editPost(post.id, tag, title.trim(), body.trim());
    else demo.addPost(slug, tag, title.trim(), body.trim());
    onDone(post ? "Saved your changes." : "Posted! It’s at the top of the list.");
  }

  return (
    <form onSubmit={submit} className="card space-y-3 p-5">
      <h2 className="section-title">{post ? ui("Edit your post") : ui("New post")}</h2>
      <label className="block text-sm font-medium">{ui("Tag")}
        <select value={tag} onChange={(e) => setTag(e.target.value)} className="input">
          {TAG_CHOICES[slug].map((choice) => <option key={choice}>{choice}</option>)}
        </select>
      </label>
      <label className="block text-sm font-medium">{ui("Title")}
        <input required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} className="input" placeholder={ui("e.g. EC 101 study group this Thursday")} />
      </label>
      <label className="block text-sm font-medium">{ui("Details")}
        <textarea required rows={3} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} className="input" />
      </label>
      <p className="text-xs text-gray-500">{ui("On the real site you can also add up to 5 photos.")}</p>
      <div className="flex gap-2">
        <button type="submit" className="btn-primary">{post ? ui("Save") : ui("Post")}</button>
        <button type="button" onClick={() => onDone()} className="btn-secondary">{ui("Cancel")}</button>
      </div>
    </form>
  );
}

function Games() {
  const { t: ui, language } = useLanguage();
  const demo = useTry();
  return (
    <section aria-label={ui("Games")} className="space-y-3">
      <h2 className="section-title px-1">{ui("Upcoming games")}</h2>
      <div className="grid gap-3 md:grid-cols-3">
        {demo.events.map((event) => <GameCard key={event.id} event={event} when={shortWhen(eventIso(event.daysAhead, event.hour), language)} dday={dDay(eventIso(event.daysAhead, event.hour), language)} />)}
      </div>
      <p className="px-1 text-xs text-gray-500">{ui("Try the full one: 3v3 basketball is full, so you’ll go on the waitlist.")}</p>
    </section>
  );
}

function GameCard({ event, when, dday }: { event: DemoEvent; when: string; dday: string }) {
  const { t: ui } = useLanguage();
  const demo = useTry();
  const going = event.going.includes(ME);
  const waitPos = event.waitlist.indexOf(ME) + 1;
  const full = event.going.length >= event.capacity;
  return (
    <div className="card flex flex-col gap-2 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="tag">{ui(event.sport)}</span>
        <span className="rounded-lg bg-brand-soft px-2 py-0.5 text-xs font-bold text-brand-dark">{dday}</span>
      </div>
      <h3 className="font-bold">{event.title}</h3>
      <p className="text-sm text-gray-500">{when} · {event.location}</p>
      <span className="flex gap-1" aria-hidden>
        {Array.from({ length: event.capacity }, (_, i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full ${i < event.going.length ? (event.going[i] === ME ? "bg-ink" : "bg-brand") : "bg-gray-200"}`} />
        ))}
      </span>
      <p className="text-sm font-semibold">
        {ui("{0} of {1} going", { 0: event.going.length, 1: event.capacity })}
        {event.waitlist.length > 0 && <span className="font-normal text-gray-500"> · {ui("{0} on the waitlist", { 0: event.waitlist.length })}</span>}
      </p>
      <div className="mt-auto flex items-center gap-2 pt-1">
        {going || waitPos ? (
          <>
            <span className={`rounded-full px-2.5 py-1 text-xs font-bold bg-gray-100 text-ink`}>
              {going ? ui("You’re going") : ui("Waitlist #{0}", { 0: waitPos })}
            </span>
            <button type="button" onClick={() => demo.leave(event.id)} className="ml-auto text-sm font-semibold text-gray-500 hover:text-brand">{ui("Leave")}</button>
          </>
        ) : (
          <button type="button" onClick={() => demo.join(event.id)} className="btn-primary w-full py-2 text-sm">{full ? ui("Join the waitlist") : ui("I’m going")}</button>
        )}
      </div>
    </div>
  );
}
