"use client";

import { useState, type FormEvent } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import LanguagePicker from "@/components/LanguagePicker";
import ThemePicker from "@/components/ThemePicker";
import Avatar from "@/components/Avatar";
import Icon from "@/components/icons";
import { REASONS } from "@/components/ReportButton";
import { categories } from "@/lib/categories";
import { FEEDBACK_STATUS, KINDS, type Kind } from "@/lib/feedback";
import { dDay, shortWhen, timeAgo } from "@/lib/format";
import { ME, eventIso, isoMinutesAgo, useTry } from "./TryState";

const tabName = { academics: "Academics", sports: "Sports", housing: "Housing" } as const;

export function TryHome() {
  const { t: ui, language } = useLanguage();
  const demo = useTry();
  const mine = demo.events.filter((e) => e.going.includes(ME) || e.waitlist.includes(ME)).sort((a, b) => a.daysAhead - b.daysAhead);
  const next = mine[0];
  const latest = demo.posts.filter((p) => !p.reported).sort((a, b) => a.minutesAgo - b.minutesAgo).slice(0, 5);

  return (
    <div className="space-y-6">
      <header className="border-b border-gray-200 pb-5">
        <p className="text-sm text-gray-500">{new Date().toLocaleDateString(language === "ko" ? "ko-KR" : "en-US", { weekday: "long", month: "long", day: "numeric" })}</p>
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight">{ui("Welcome! This is your Home page.")}</h1>
      </header>
      {/* Big screens: the heading gets a row of its own, so the right column starts level with the posts box. */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_300px] xl:grid-rows-[auto_1fr] xl:gap-y-0">
        <section className="min-w-0 xl:col-start-1 xl:row-span-2 xl:row-start-1 xl:grid xl:grid-rows-subgrid xl:items-start">
          <h2 className="section-title mb-3 px-1">{ui("Latest from everyone")}</h2>
          <ul className="card divide-y divide-gray-100 overflow-hidden">
            {latest.map((post) => (
              <li key={post.id}>
                <button type="button" onClick={() => { demo.setTab(post.category); demo.setFocusPost(post.id); }} className="flex w-full gap-3 px-4 py-4 text-left hover:bg-gray-50 sm:px-5">
                  <Avatar name={post.author ?? ui("You")} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm"><span className="font-bold">{post.author ?? ui("You")}</span><span className="ml-2 text-gray-500">{timeAgo(isoMinutesAgo(post.minutesAgo), language)}</span></span>
                    <span className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-md bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-700"><Icon name={post.category} className="h-3.5 w-3.5" />{ui(tabName[post.category])}</span>
                      <span className="tag">{post.tag}</span>
                    </span>
                    <span className="mt-1.5 block break-words text-[16px] font-bold leading-snug">{post.title}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
        <aside className="space-y-4 xl:col-start-2 xl:row-start-2 xl:self-start">
          <section className="rounded-3xl bg-ink p-5 text-paper">
            <h2 className="text-sm font-semibold opacity-70">{ui("Up next")}</h2>
            {next ? (
              <>
                <p className="mt-2 text-4xl font-extrabold tracking-tight">{dDay(eventIso(next.daysAhead, next.hour), language)}</p>
                <p className="mt-2 text-lg font-bold">{next.title}</p>
                <p className="text-sm opacity-70">{shortWhen(eventIso(next.daysAhead, next.hour), language)} · {next.location}</p>
              </>
            ) : (
              <>
                <p className="mt-2 text-lg font-bold">{ui("Nothing planned yet")}</p>
                <button type="button" onClick={() => demo.setTab("sports")} className="mt-3 inline-flex rounded-full bg-paper px-4 py-2 text-sm font-semibold text-ink">{ui("Find a game")}</button>
              </>
            )}
          </section>
          <section className="card p-5">
            <h2 className="section-title">{ui("Your schedule")}</h2>
            {mine.length === 0 ? <p className="muted mt-2">{ui("Games you RSVP to show up here with a countdown.")}</p> : (
              <ul className="mt-3 space-y-3">
                {mine.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 text-sm">
                    <span className="w-12 shrink-0 rounded-lg bg-brand-soft py-1 text-center text-xs font-bold text-brand-dark">{dDay(eventIso(e.daysAhead, e.hour), language)}</span>
                    <span className="min-w-0"><span className="block truncate font-semibold">{e.title}</span>
                      <span className="text-gray-500">{e.waitlist.includes(ME) ? ui("You’re on the waitlist") : shortWhen(eventIso(e.daysAhead, e.hour), language)}</span></span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

export function TrySettings() {
  const { t: ui, language } = useLanguage();
  const demo = useTry();
  const [reportsTab, setReportsTab] = useState<"feedback" | "reports">("reports");
  const reported = demo.posts.filter((p) => p.reported);
  const [withdrawn, setWithdrawn] = useState<number[]>([]);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-[28px] font-extrabold tracking-tight">{ui("My settings")}</h1>
      <LanguagePicker />

      <section className="card space-y-3 p-5">
        <h2 className="section-title">{ui("What I follow")}</h2>
        {demo.follows.length === 0 ? <p className="text-gray-600">{ui("Nothing yet. Pick a filter on Academics, Sports or Housing and click Follow.")}</p> : (
          <ul className="space-y-2">
            {demo.follows.map((f) => (
              <li key={f.category + f.filter} className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 px-3 py-2">
                <span className="text-sm font-medium">{ui(tabName[f.category])}: {ui(f.filter)}</span>
                <button type="button" onClick={() => demo.toggleFollow(f.category, f.filter)} className="btn-secondary px-3 py-1">{ui("Unfollow")}</button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="section-title">{ui("My reports & feedback")}</h2>
            <p className="muted">{ui("Only you and the team can see these.")}</p>
          </div>
          <div role="tablist" className="inline-flex rounded-full bg-gray-100 p-1">
            {(["feedback", "reports"] as const).map((id) => (
              <button key={id} type="button" role="tab" aria-selected={reportsTab === id} onClick={() => setReportsTab(id)}
                className={`rounded-full px-3 py-1 text-sm font-semibold ${reportsTab === id ? "bg-white text-ink shadow-sm" : "text-gray-500"}`}>
                {ui(id === "feedback" ? "Feedback" : "Reports")}<span className="ml-1 font-normal text-gray-500">{id === "feedback" ? demo.feedback.length : reported.length || ""}</span>
              </button>
            ))}
          </div>
        </div>
        {reportsTab === "reports" ? (
          reported.length === 0 && withdrawn.length === 0 ? <p className="muted">{ui("You haven’t reported any posts. Try the Report link on a post in Academics, like the textbook ad.")}</p> : (
            <ul className="divide-y divide-gray-100">
              {reported.map((post) => (
                <li key={post.id} className="py-3 first:pt-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-sm">
                    <span className="tag">{ui(REASONS.find((r) => r.value === post.reported)?.label ?? "Something else")}</span>
                    <span className="ml-auto rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-600">{ui("Waiting for review")}</span>
                  </div>
                  <p className="mt-1.5 truncate text-sm font-semibold">{post.title}</p>
                  <button type="button" onClick={() => { demo.withdrawReport(post.id); setWithdrawn((w) => [...w, post.id]); }} className="mt-1 text-sm font-semibold text-brand hover:underline">{ui("Withdraw report")}</button>
                </li>
              ))}
              {withdrawn.filter((id) => !reported.some((p) => p.id === id)).map((id) => {
                const post = demo.posts.find((p) => p.id === id);
                if (!post) return null;
                const where = categories.find((c) => c.slug === post.category)!;
                return (
                  <li key={`w-${id}`} className="py-3 first:pt-0">
                    <div className="flex items-center gap-1.5 text-sm"><span className="ml-auto rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-500">{ui("Withdrawn")}</span></div>
                    <p className="mt-1.5 truncate text-sm font-semibold">{post.title}</p>
                    <p className="mt-1 text-sm"><span className="text-gray-600">{ui("The post is back in {0}.", { 0: ui(where.label) })}</span>{" "}
                      <button type="button" onClick={() => { demo.setTab(post.category); demo.setFocusPost(post.id); }} className="font-semibold text-brand hover:underline">{ui("View post")}</button></p>
                  </li>
                );
              })}
            </ul>
          )
        ) : (
          <ul className="divide-y divide-gray-100">
            {demo.feedback.map((item) => (
              <li key={item.id} className="py-3 first:pt-0">
                <div className="flex flex-wrap items-center gap-1.5 text-sm">
                  <span className="tag">{ui(KINDS.find((k) => k.value === item.kind)?.label)}</span>
                  {item.page && <span className="tag bg-gray-100 text-gray-600">{ui(item.page)}</span>}
                  <span className="text-gray-400">{timeAgo(isoMinutesAgo(item.minutesAgo), language)}</span>
                  <span className={`ml-auto rounded-full px-2 py-0.5 text-xs font-semibold ${FEEDBACK_STATUS[item.status].className}`}>{ui(FEEDBACK_STATUS[item.status].label)}</span>
                </div>
                <p className="mt-1.5 text-sm text-gray-800">{item.message}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ThemePicker />
      <SendFeedback />
    </div>
  );
}

function SendFeedback() {
  const { t: ui } = useLanguage();
  const demo = useTry();
  const [kind, setKind] = useState<Kind>("idea");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (message.trim().length < 5) return;
    demo.sendFeedback(kind, "Whole site", message.trim());
    setMessage("");
    setSent(true);
  }

  return (
    <form onSubmit={submit} className="card space-y-3 p-5">
      <h2 className="section-title flex items-center gap-2"><Icon name="feedback" className="h-5 w-5 text-brand" />{ui("Send feedback")}</h2>
      <div className="flex flex-wrap gap-1.5">
        {KINDS.map((k) => (
          <button key={k.value} type="button" aria-pressed={kind === k.value} onClick={() => setKind(k.value)} className={`chip px-3 py-1 text-sm ${kind === k.value ? "chip-on" : ""}`}>{ui(k.label)}</button>
        ))}
      </div>
      <textarea required minLength={5} rows={3} value={message} onChange={(e) => { setMessage(e.target.value); setSent(false); }}
        placeholder={ui(KINDS.find((k) => k.value === kind)?.hint)} aria-label={ui("Your message")} className="input" />
      <div className="flex items-center gap-3">
        <button type="submit" className="btn-primary">{ui("Send")}</button>
        {sent && <p role="status" className="text-sm text-gray-600">{ui("Sent! It’s now under My reports & feedback.")}</p>}
      </div>
    </form>
  );
}
