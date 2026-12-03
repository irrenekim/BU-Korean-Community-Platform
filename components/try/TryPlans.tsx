"use client";

import { useState, type FormEvent, type PointerEvent } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import Avatar from "@/components/Avatar";
import Icon, { type IconName } from "@/components/icons";
import { WEEKDAYS, rangeLabel } from "@/lib/schedule";
import { DAY_FROM, DAY_TO, DIRECTORY, FRIENDS, freeWindows, friendBusy, type FriendId, type Span } from "@/lib/tryDemo";
import { useTry, type PlansTab } from "./TryState";

const WEEK = [1, 2, 3, 4, 5];
const nameOf = (id: string) => FRIENDS.find((f) => f.id === id)?.name ?? DIRECTORY[id] ?? id;
const busyOf = (id: string, weekday: number): Span[] => (FRIENDS.some((f) => f.id === id) ? friendBusy(id as FriendId, weekday) : []);
const toTime = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const fromTime = (value: string) => { const [h, m] = value.split(":").map(Number); return h * 60 + m; };

export default function TryPlans() {
  const { t: ui } = useLanguage();
  const demo = useTry();
  const tabs: [PlansTab, string, IconName][] = [["week", "My week", "calendar"], ["find", "Find a time", "clock"], ["friends", "Friends", "friends"]];
  return (
    <div className="space-y-6">
      <header className="flex items-start gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white text-brand ring-1 ring-gray-200"><Icon name="calendar" className="h-6 w-6" /></span>
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight">{ui("Plans")}</h1>
      </header>
      <div role="tablist" aria-label={ui("Plans sections")} className="flex gap-6 border-b border-gray-200">
        {tabs.map(([id, label, icon]) => (
          <button key={id} type="button" role="tab" aria-selected={demo.plansTab === id} onClick={() => demo.setPlansTab(id)}
            className={`-mb-px flex items-center gap-2 border-b-2 pb-3 text-[15px] transition ${demo.plansTab === id ? "border-brand font-bold text-ink" : "border-transparent font-medium text-gray-500 hover:text-ink"}`}>
            <Icon name={icon} className="h-[18px] w-[18px]" />{ui(label)}
            {id === "friends" && demo.incoming.length > 0 && <span className="rounded-full bg-brand px-1.5 text-xs font-bold text-on-brand">{demo.incoming.length}</span>}
          </button>
        ))}
      </div>
      {demo.plansTab === "week" && <Week />}
      {demo.plansTab === "find" && <Find />}
      {demo.plansTab === "friends" && <Friends />}
    </div>
  );
}

function Week() {
  const { t: ui, language } = useLanguage();
  const demo = useTry();
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [days, setDays] = useState<number[]>([1, 3]);
  const [start, setStart] = useState(600);
  const [end, setEnd] = useState(675);
  const [showName, setShowName] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || !days.length || end <= start) return;
    demo.addBlocks(title.trim(), days, start, end, showName);
    setAdding(false);
    setTitle("");
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="muted">{ui("Your classes and anything busy, every week.")}</p>
        {!adding && <button type="button" onClick={() => setAdding(true)} className="btn-primary">{ui("Add a class")}</button>}
      </div>
      {adding && (
        <form onSubmit={submit} className="card space-y-4 p-5">
          <input autoFocus required maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} aria-label={ui("What is it?")}
            placeholder={ui("e.g. CS 111 lecture, Work shift")}
            className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-lg font-semibold placeholder:font-medium placeholder:text-gray-400 focus:border-brand focus:bg-white focus:outline-none" />
          <div className="divide-y divide-gray-100 rounded-2xl bg-gray-50 px-4">
            <div className="grid items-center gap-2 py-3 sm:grid-cols-[120px_1fr]">
              <span className="text-sm font-medium text-gray-500 sm:text-right">{ui("Repeats on")}</span>
              <div className="flex flex-wrap gap-1.5">
                {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                  <button key={d} type="button" aria-pressed={days.includes(d)} onClick={() => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d])}
                    className={`h-9 min-w-11 rounded-full px-2.5 text-sm font-semibold ${days.includes(d) ? "bg-brand text-on-brand" : "bg-white text-gray-600 ring-1 ring-gray-200"}`}>{ui(WEEKDAYS[d])}</button>
                ))}
              </div>
            </div>
            <label className="grid items-center gap-2 py-3 sm:grid-cols-[120px_1fr]">
              <span className="text-sm font-medium text-gray-500 sm:text-right">{ui("Starts")}</span>
              <input type="time" step={900} value={toTime(start)} onChange={(e) => setStart(fromTime(e.target.value))} className="w-40 rounded-xl border border-gray-200 bg-white px-3 py-2" />
            </label>
            <label className="grid items-center gap-2 py-3 sm:grid-cols-[120px_1fr]">
              <span className="text-sm font-medium text-gray-500 sm:text-right">{ui("Ends")}</span>
              <input type="time" step={900} value={toTime(end)} onChange={(e) => setEnd(fromTime(e.target.value))} className="w-40 rounded-xl border border-gray-200 bg-white px-3 py-2" />
            </label>
            <label className="grid items-center gap-2 py-3 sm:grid-cols-[120px_1fr]">
              <span className="text-sm font-medium text-gray-500 sm:text-right">{ui("Friends see")}</span>
              <span className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showName} onChange={(e) => setShowName(e.target.checked)} />
                {ui("Show the name to friends ")}<span className="text-gray-500">{ui("(otherwise they only see “Busy”)")}</span></span>
            </label>
          </div>
          {end <= start && <p role="alert" className="text-sm text-brand">{ui("End time must be after the start time.")}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={!days.length || end <= start} className="btn-primary">{ui("Save")}</button>
            <button type="button" onClick={() => setAdding(false)} className="btn-secondary">{ui("Cancel")}</button>
          </div>
        </form>
      )}
      <div className="grid gap-3 sm:grid-cols-5">
        {WEEK.map((d) => {
          const list = demo.blocks.filter((b) => b.weekday === d).sort((a, b) => a.start - b.start);
          return (
            <div key={d} className="card space-y-2 p-3">
              <p className="text-sm font-bold">{ui(WEEKDAYS[d])}</p>
              {list.length === 0 && <p className="text-xs text-gray-400">{ui("Free all day")}</p>}
              {list.map((b) => (
                <div key={b.id} className="group rounded-xl bg-ink px-2.5 py-2 text-paper">
                  <p className="truncate text-[13px] font-semibold">{b.title}</p>
                  <p className="text-[11px] opacity-75">{rangeLabel(b.start, b.end, language)}</p>
                  <p className="mt-1 flex items-center justify-between text-[11px] opacity-75">
                    <span>{b.showName ? ui("Friends see the name") : ui("Friends see “Busy”")}</span>
                    <button type="button" onClick={() => demo.deleteBlock(b.id)} className="font-semibold underline">{ui("Delete")}</button>
                  </p>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Find() {
  const { t: ui, language } = useLanguage();
  const demo = useTry();
  const { find } = demo;
  const [made, setMade] = useState(false);
  const set = (change: Partial<typeof find>) => { demo.setFind({ ...find, pick: null, ...change }); setMade(false); };

  const mine: Span[] = demo.blocks.filter((b) => b.weekday === find.weekday).map((b) => ({ start: b.start, end: b.end }));
  const rows = [{ id: "me", name: ui("You"), busy: mine }, ...find.with.map((id) => ({ id, name: nameOf(id), busy: busyOf(id, find.weekday) }))];
  const all = rows.flatMap((r) => r.busy);
  const free = freeWindows(all, 15);
  const fits = freeWindows(all, find.minutes);
  const pickStart = find.pick ?? fits[0]?.start ?? null;
  const pick = pickStart != null && fits.some((s) => pickStart >= s.start && pickStart + find.minutes <= s.end) ? { start: pickStart, end: pickStart + find.minutes } : null;
  const hours = Array.from({ length: (DAY_TO - DAY_FROM) / 60 + 1 }, (_, i) => DAY_FROM / 60 + i);
  const pct = (m: number) => ((m - DAY_FROM) / (DAY_TO - DAY_FROM)) * 100;
  const hourLabel = (h: number) => language === "ko" ? `${h}시` : `${h % 12 === 0 ? 12 : h % 12}${h < 12 ? "am" : "pm"}`;

  // Tap or drag on any row to move your pick to a time that works.
  function pickAt(event: PointerEvent<HTMLDivElement>) {
    if (event.type === "pointermove" && event.buttons !== 1) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const minute = DAY_FROM + ((event.clientX - rect.left) / rect.width) * (DAY_TO - DAY_FROM);
    const startAt = Math.round((minute - find.minutes / 2) / 15) * 15;
    const slot = fits.find((s) => minute >= s.start && minute <= s.end);
    if (!slot) return;
    demo.setFind({ ...find, pick: Math.min(Math.max(startAt, slot.start), slot.end - find.minutes) });
    setMade(false);
  }

  const dayName = ui(["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"][find.weekday]);

  return (
    <div className="space-y-5">
      <div className="card space-y-4 p-5">
        <div>
          <p className="mb-2 text-sm font-semibold">{ui("With")}</p>
          <div className="flex flex-wrap gap-2">
            {demo.friends.map((id) => {
              const on = find.with.includes(id);
              return (
                <button key={id} type="button" aria-pressed={on} onClick={() => set({ with: on ? find.with.filter((x) => x !== id) : [...find.with, id] })}
                  className={`chip gap-2 pl-1.5 ${on ? "chip-on" : ""}`}><Avatar name={nameOf(id)} size="sm" />{nameOf(id)}</button>
              );
            })}
          </div>
        </div>
        <div className="flex flex-wrap gap-6">
          <div>
            <p className="mb-2 text-sm font-semibold">{ui("How long")}</p>
            <div className="inline-flex rounded-full bg-gray-100 p-1">
              {[30, 60, 120].map((d) => (
                <button key={d} type="button" aria-pressed={find.minutes === d} onClick={() => set({ minutes: d })}
                  className={`rounded-full px-3.5 py-1 text-sm font-semibold ${find.minutes === d ? "bg-white text-ink shadow-sm" : "text-gray-500"}`}>{d < 60 ? ui("{0}m", { 0: d }) : ui("{0}h", { 0: d / 60 })}</button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold">{ui("Day")}</p>
            <div className="flex gap-1.5">
              {WEEK.map((d) => (
                <button key={d} type="button" aria-pressed={find.weekday === d} onClick={() => set({ weekday: d })} className={`chip px-3 py-1 ${find.weekday === d ? "chip-on" : ""}`}>{ui(WEEKDAYS[d])}</button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <section className="card overflow-x-auto p-5">
        <p className="mb-3 text-sm text-gray-500">{ui("Tap or drag across the timeline to move your pick.")}</p>
        <div className="min-w-[600px] space-y-2">
          <div className="flex gap-2">
            <span className="w-28 shrink-0" />
            <div className="relative h-4 flex-1 text-[11px] text-gray-500">
              {hours.map((h, i) => (
                <span key={h} className="absolute whitespace-nowrap" style={{ left: `${pct(h * 60)}%`, transform: i === 0 ? "none" : i === hours.length - 1 ? "translateX(-100%)" : "translateX(-50%)" }}>{hourLabel(h)}</span>
              ))}
            </div>
          </div>
          {[...rows, { id: "all", name: ui("Everyone"), busy: [] as Span[] }].map((row) => (
            <div key={row.id} className="flex items-center gap-2">
              <span className={`flex w-28 shrink-0 items-center gap-1.5 truncate text-sm ${row.id === "all" ? "font-bold" : ""}`}>
                {row.id !== "all" && <Avatar name={row.name} size="sm" />}{row.name}
              </span>
              <div onPointerDown={pickAt} onPointerMove={pickAt} className="relative h-8 flex-1 cursor-pointer touch-none overflow-hidden rounded-lg bg-gray-50 ring-1 ring-gray-200">
                {hours.slice(1, -1).map((h) => <span key={h} aria-hidden className="absolute inset-y-0 w-px bg-gray-200" style={{ left: `${pct(h * 60)}%` }} />)}
                {row.busy.map((b, i) => <span key={i} className="absolute inset-y-1 rounded-md bg-[repeating-linear-gradient(135deg,var(--color-gray-300)_0_2px,transparent_2px_6px)]" style={{ left: `${pct(b.start)}%`, width: `${pct(b.end) - pct(b.start)}%` }} />)}
                {row.id === "all" && free.map((s) => <span key={s.start} className="absolute inset-y-1 rounded-md bg-brand-soft" style={{ left: `${pct(s.start)}%`, width: `${pct(s.end) - pct(s.start)}%` }} />)}
                {pick && <span className={`absolute inset-y-0 rounded-md ${row.id === "all" ? "bg-brand" : "ring-2 ring-brand"}`} style={{ left: `${pct(pick.start)}%`, width: `${pct(pick.end) - pct(pick.start)}%` }} />}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="section-title">{find.with.length ? ui("Everyone’s free") : ui("You’re free")} · {dayName}</h2>
        {fits.length === 0 ? <p className="text-sm">{ui("Nothing works for everyone. Try a shorter plan or fewer people.")}</p> : (
          <div className="grid gap-2 sm:grid-cols-3">
            {fits.map((s) => (
              <button key={s.start} type="button" aria-pressed={pick?.start === s.start} onClick={() => { demo.setFind({ ...find, pick: s.start }); setMade(false); }}
                className={`rounded-2xl px-3 py-2.5 text-left text-sm ${pick && pick.start >= s.start && pick.end <= s.end ? "bg-ink text-paper" : "bg-gray-50 hover:bg-gray-100"}`}>
                <span className="font-semibold">{rangeLabel(s.start, s.end, language)}</span>
              </button>
            ))}
          </div>
        )}
        {pick && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-brand-soft p-4">
            <div>
              <p className="text-xs font-semibold text-brand-dark">{ui("New plan")}</p>
              <p className="font-bold">{dayName}, {rangeLabel(pick.start, pick.end, language)}</p>
              <p className="text-sm text-gray-700">{find.with.length ? ui("Inviting {0}", { 0: find.with.map(nameOf).join(", ") }) : ui("Just you")}</p>
            </div>
            {made ? <p role="status" className="font-semibold text-ink">{ui("Plan made! See it under My plans.")}</p> : (
              <button type="button" onClick={() => { demo.makePlan({ weekday: find.weekday, start: pick.start, end: pick.end, with: find.with }); setMade(true); }} className="btn-primary">{ui("Make the plan")}</button>
            )}
          </div>
        )}
      </section>

      {demo.plans.length > 0 && (
        <section className="card p-5">
          <h2 className="section-title">{ui("My plans")}</h2>
          <ul className="mt-3 space-y-2">
            {demo.plans.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 rounded-2xl bg-gray-50 px-3 py-2.5 text-sm">
                <span><b>{ui(["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"][p.weekday])}, {rangeLabel(p.start, p.end, language)}</b>
                  <span className="block text-gray-500">{p.with.length ? ui("Inviting {0}", { 0: p.with.map(nameOf).join(", ") }) : ui("Just you")}</span></span>
                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-600">{ui("Waiting for replies")}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Friends() {
  const { t: ui } = useLanguage();
  const demo = useTry();
  const [handle, setHandle] = useState("");
  const [confirming, setConfirming] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string; values?: Record<number, string> } | null>(null);
  const changesLeft = 3 - demo.usernameChanges;

  function pick(event: FormEvent) {
    event.preventDefault();
    const clean = handle.trim().toLowerCase().replace(/^@/, "");
    if (!/^[a-z0-9_.]{3,20}$/.test(clean)) return setMessage({ ok: false, text: "Use 3–20 letters, numbers, dots or underscores." });
    if (clean in DIRECTORY || FRIENDS.some((f) => f.id === clean)) return setMessage({ ok: false, text: "@{0} is taken. Try another.", values: { 0: clean } });
    setMessage(null);
    setConfirming(clean);
  }

  function add(event: FormEvent) {
    event.preventDefault();
    const clean = search.trim().toLowerCase().replace(/^@/, "");
    if (!clean) return;
    if (demo.friends.includes(clean)) return setMessage({ ok: false, text: "You and @{0} are already friends or have a request open.", values: { 0: clean } });
    if (!(clean in DIRECTORY)) return setMessage({ ok: false, text: "No one is @{0} yet. Check the spelling, or send them your invite link.", values: { 0: clean } });
    demo.sendRequest(clean);
    setSearch("");
    setMessage({ ok: true, text: "Request sent to @{0}.", values: { 0: clean } });
  }

  if (!demo.username || editing) {
    return (
      <div className="card mx-auto max-w-lg space-y-4 p-6">
        <div>
          <h2 className="section-title">{editing ? ui("Change your @username") : ui("Pick your @username")}</h2>
          <p className="muted mt-1">{editing ? ui("{0} of 3 changes left in the last 30 days.", { 0: changesLeft }) : ui("Friends add you with it. You can use your name or your BU login.")}</p>
        </div>
        {confirming ? (
          <div className="space-y-3 rounded-2xl bg-brand-soft p-4">
            <p className="font-bold text-brand-dark">{ui("Use @{0} as your username?", { 0: confirming })}</p>
            <p className="text-sm text-gray-700">{ui("Friends will find you by @{0}. You can only change it 3 times in 30 days, so make sure it’s your own name.", { 0: confirming })}</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => { demo.chooseUsername(confirming); setConfirming(null); setEditing(false); setHandle(""); }} className="btn-primary">{ui("Yes, I’m @{0}", { 0: confirming })}</button>
              <button type="button" onClick={() => setConfirming(null)} className="btn-secondary">{ui("Edit")}</button>
            </div>
          </div>
        ) : (
          <form onSubmit={pick} className="space-y-3">
            <p className="rounded-xl bg-gray-100 px-3 py-2 text-sm text-gray-700">{ui("This is your own @username, the name friends search to add you. Use your name or BU login, not a friend’s.")}</p>
            <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 focus-within:border-brand">
              <span className="text-gray-400">@</span>
              <input autoFocus value={handle} onChange={(e) => setHandle(e.target.value)} maxLength={20} placeholder={ui("irenekim")} aria-label={ui("Username")}
                autoComplete="off" className="min-w-0 flex-1 bg-transparent py-2.5 outline-none" />
            </div>
            {message && <p role="status" className={`text-sm ${message.ok ? "text-green-700" : "text-brand"}`}>{ui(message.text, message.values)}</p>}
            <div className="flex gap-2">
              <button type="submit" disabled={!handle.trim()} className="btn-primary">{editing ? ui("Continue") : ui("Save username")}</button>
              {editing && <button type="button" onClick={() => setEditing(false)} className="btn-secondary">{ui("Cancel")}</button>}
            </div>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="space-y-6">
        <form onSubmit={add} className="card space-y-3 p-5">
          <h2 className="section-title">{ui("Add a friend")}</h2>
          <div className="flex gap-2">
            <div className="flex flex-1 items-center gap-1 rounded-full bg-gray-100 px-4 focus-within:ring-2 focus-within:ring-brand">
              <span className="text-gray-400">@</span>
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={ui("their username")} aria-label={ui("Friend's username")} autoComplete="off" className="min-w-0 flex-1 bg-transparent py-2.5 text-sm outline-none" />
            </div>
            <button type="submit" disabled={!search.trim()} className="btn-primary">{ui("Send request")}</button>
          </div>
          <p className="text-xs text-gray-500">{ui("Try @seojin or @hyejin.")}</p>
          {message && <p role="status" className={`text-sm ${message.ok ? "text-green-700" : "text-brand"}`}>{ui(message.text, message.values)}</p>}
        </form>
        {demo.incoming.length > 0 && (
          <section className="card p-5">
            <h2 className="section-title">{ui("Requests for you")}</h2>
            <ul className="mt-3 divide-y divide-gray-100">
              {demo.incoming.map((id) => (
                <li key={id} className="flex items-center gap-3 py-3">
                  <Avatar name={nameOf(id)} /><span className="min-w-0 flex-1"><span className="block font-semibold">{nameOf(id)}</span><span className="text-sm text-gray-500">@{id}</span></span>
                  <button type="button" onClick={() => demo.accept(id)} className="btn-primary px-3 py-1.5">{ui("Accept")}</button>
                  <button type="button" onClick={() => demo.decline(id)} className="btn-secondary px-3 py-1.5">{ui("Decline")}</button>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="card p-5">
          <h2 className="section-title">{ui("Friends ")}<span className="font-normal text-gray-500">{demo.friends.length}</span></h2>
          <ul className="mt-3 divide-y divide-gray-100">
            {demo.friends.map((id) => (
              <li key={id} className="flex items-center gap-3 py-3">
                <Avatar name={nameOf(id)} /><span className="min-w-0 flex-1"><span className="block font-semibold">{nameOf(id)}</span><span className="text-sm text-gray-500">@{id}</span></span>
                <button type="button" onClick={() => demo.removeFriend(id)} className="btn-ghost text-sm">{ui("Remove")}</button>
              </li>
            ))}
          </ul>
          {demo.sent.length > 0 && <p className="muted mt-3">{ui("Waiting for: ")}{demo.sent.map((id) => `@${id}`).join(", ")}</p>}
        </section>
      </div>
      <aside className="space-y-4">
        <section className="card p-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="section-title truncate">{ui("You’re @{0}", { 0: demo.username })}</h2>
            {changesLeft > 0 && <button type="button" onClick={() => { setEditing(true); setMessage(null); }} className="shrink-0 text-sm font-semibold text-brand hover:underline">{ui("Change")}</button>}
          </div>
          <p className="muted mt-1">{ui("Send this link. Anyone with a BU account who opens it can add you in one tap.")}</p>
          <p className="mt-3 truncate rounded-xl bg-gray-100 px-3 py-2 text-sm">bukorean.vercel.app/plans?add={demo.username}</p>
        </section>
        <section className="card p-5">
          <h2 className="section-title">{ui("What friends can see")}</h2>
          <p className="muted mt-1">{ui("Only when you’re busy, not what you’re doing, unless you turn on “Show the name to friends” for a class. Games you RSVP to are public on Sports anyway.")}</p>
        </section>
      </aside>
    </div>
  );
}
