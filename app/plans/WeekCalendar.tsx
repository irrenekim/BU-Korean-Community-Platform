"use client";

import { useLanguage } from "@/components/LanguageProvider";

import Link from "next/link";
import { useRef, useState, type FormEvent, type PointerEvent } from "react";
import { useSupabase } from "@/lib/supabase/client";
import {
  DAY_END, DAY_START, EVENT_MINUTES, WEEKDAYS, addDays, minutesLabel, rangeLabel, sameDay, startOfWeek, type Block,
} from "@/lib/schedule";
import type { MyEvent } from "./usePlans";

const HOUR_PX = 44;
const SNAP = 15;
const toPx = (min: number) => ((min - DAY_START) / 60) * HOUR_PX;

// One activity can repeat on several days. Each day is its own row in the database,
// so `ids` maps the days already saved to their row ids.
type Draft = { ids: Record<number, number>; weekdays: number[]; start: number; end: number; title: string; isPublic: boolean };
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Mon first, like class schedules

// Your week: classes and anything busy repeat every week; sports events you
// RSVP'd to show on their date. Drag on an empty time to add something.
export default function WeekCalendar({ blocks, events, onChange }: {
  blocks: Block[];
  events: MyEvent[];
  onChange: () => void;
}) {
  const { t: ui, language, locale } = useLanguage();
  const supabase = useSupabase();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [drag, setDrag] = useState<{ weekday: number; from: number; to: number } | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState("");
  const dragging = useRef(false);
  const today = new Date();

  function minuteAt(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const raw = DAY_START + ((event.clientY - rect.top) / HOUR_PX) * 60;
    return Math.min(DAY_END, Math.max(DAY_START, Math.round(raw / SNAP) * SNAP));
  }

  function startDrag(weekday: number, event: PointerEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return; // started on an existing block
    event.currentTarget.setPointerCapture(event.pointerId);
    dragging.current = true;
    const at = minuteAt(event);
    setDrag({ weekday, from: at, to: at + 60 });
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    if (!dragging.current || !drag) return;
    const at = minuteAt(event);
    setDrag({ ...drag, to: Math.max(at, drag.from + SNAP) });
  }

  function endDrag() {
    if (!dragging.current || !drag) return;
    dragging.current = false;
    setDraft({ ids: {}, weekdays: [drag.weekday], start: drag.from, end: Math.min(drag.to, DAY_END), title: "", isPublic: false });
    setDrag(null);
  }

  // Opening a block also picks up the same activity on its other days
  // (same name, times and visibility), so Mon/Wed/Fri classes edit together.
  function openBlock(block: Block) {
    const series = blocks.filter((b) => b.id && b.title === block.title && b.start_min === block.start_min
      && b.end_min === block.end_min && Boolean(b.is_public) === Boolean(block.is_public));
    setError("");
    setDraft({
      ids: Object.fromEntries(series.map((b) => [b.weekday, b.id as number])),
      weekdays: series.map((b) => b.weekday),
      start: block.start_min, end: block.end_min, title: block.title ?? "", isPublic: Boolean(block.is_public),
    });
  }

  function toggleDay(weekday: number) {
    if (!draft) return;
    const on = draft.weekdays.includes(weekday);
    setDraft({ ...draft, weekdays: on ? draft.weekdays.filter((d) => d !== weekday) : [...draft.weekdays, weekday] });
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!draft || !draft.title.trim()) return;
    if (!draft.weekdays.length) return setError("Pick at least one day.");
    setError("");
    const values = { title: draft.title.trim(), start_min: draft.start, end_min: draft.end, is_public: draft.isPublic };
    const kept = draft.weekdays.filter((d) => draft.ids[d]);
    const added = draft.weekdays.filter((d) => !draft.ids[d]);
    const dropped = Object.keys(draft.ids).map(Number).filter((d) => !draft.weekdays.includes(d));
    const results = await Promise.all([
      ...kept.map((d) => supabase.from("schedule_blocks").update({ ...values, weekday: d }).eq("id", draft.ids[d])),
      ...(added.length ? [supabase.from("schedule_blocks").insert(added.map((d) => ({ ...values, weekday: d })))] : []),
      ...(dropped.length ? [supabase.from("schedule_blocks").delete().in("id", dropped.map((d) => draft.ids[d]))] : []),
    ]);
    if (results.some((r) => r.error)) {
      onChange();
      return setError("Could not save. Check the times and try again.");
    }
    setDraft(null);
    onChange();
  }

  async function remove() {
    const ids = draft ? Object.values(draft.ids) : [];
    if (!ids.length) return;
    const { error: deleteError } = await supabase.from("schedule_blocks").delete().in("id", ids);
    if (deleteError) return setError("Could not delete.");
    setDraft(null);
    onChange();
  }

  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const hours = Array.from({ length: (DAY_END - DAY_START) / 60 + 1 }, (_, i) => DAY_START + i * 60);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button type="button" aria-label={ui("Previous week")} onClick={() => setWeekStart(addDays(weekStart, -7))} className="btn-secondary px-3">‹</button>
          <button type="button" onClick={() => setWeekStart(startOfWeek(new Date()))} className="btn-secondary">{ui("This week")}</button>
          <button type="button" aria-label={ui("Next week")} onClick={() => setWeekStart(addDays(weekStart, 7))} className="btn-secondary px-3">›</button>
          <span className="ml-2 font-semibold">
            {days[0].toLocaleDateString(locale, { month: "short", day: "numeric" })} – {days[6].toLocaleDateString(locale, { month: "short", day: "numeric" })}
          </span>
        </div>
        <button type="button" onClick={() => { setError(""); setDraft({ ids: {}, weekdays: [today.getDay()], start: 600, end: 660, title: "", isPublic: false }); }}
          className="btn-primary">{ui("Add a class")}</button>
      </div>
      <p className="muted">{ui("Drag to add a weekly activity.")}</p>

      {draft && (
        <form onSubmit={save} className="card space-y-4 p-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="section-title">{Object.keys(draft.ids).length ? ui("Edit") : ui("Add to your week")}</h3>
            <button type="button" aria-label={ui("Close")} onClick={() => { setDraft(null); setError(""); }}
              className="grid h-8 w-8 place-items-center rounded-full text-lg text-gray-500 hover:bg-gray-100 hover:text-ink">×</button>
          </div>
          <input autoFocus required maxLength={80} value={draft.title} aria-label={ui("What is it?")}
            placeholder={ui("e.g. CS 111 lecture, Work shift")}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-lg font-semibold placeholder:font-medium placeholder:text-gray-400 focus:border-brand focus:bg-white focus:outline-none" />

          {/* Label on the left, control on the right — like a calendar app's event card */}
          <div className="divide-y divide-gray-100 rounded-2xl bg-gray-50 px-4">
            <div className="grid items-center gap-2 py-3 sm:grid-cols-[120px_1fr]">
              <span id="repeat-days" className="text-sm font-medium text-gray-500 sm:text-right">{ui("Repeats on")}</span>
              <div role="group" aria-labelledby="repeat-days" className="flex flex-wrap gap-1.5">
                {DAY_ORDER.map((d) => {
                  const on = draft.weekdays.includes(d);
                  return (
                    <button key={d} type="button" aria-pressed={on} onClick={() => toggleDay(d)}
                      className={`h-9 min-w-11 rounded-full px-2.5 text-sm font-semibold transition ${
                        on ? "bg-brand text-on-brand" : "bg-white text-gray-600 ring-1 ring-gray-200 hover:ring-gray-300"}`}>
                      {ui(WEEKDAYS[d])}
                    </button>
                  );
                })}
              </div>
            </div>
            <label className="grid items-center gap-2 py-3 sm:grid-cols-[120px_1fr]">
              <span className="text-sm font-medium text-gray-500 sm:text-right">{ui("Starts")}</span>
              <input type="time" step={900} required value={toTime(draft.start)}
                onChange={(e) => setDraft({ ...draft, start: fromTime(e.target.value) })}
                className="w-40 rounded-xl border border-gray-200 bg-white px-3 py-2 focus:border-brand focus:outline-none" />
            </label>
            <label className="grid items-center gap-2 py-3 sm:grid-cols-[120px_1fr]">
              <span className="text-sm font-medium text-gray-500 sm:text-right">{ui("Ends")}</span>
              <input type="time" step={900} required value={toTime(draft.end)}
                onChange={(e) => setDraft({ ...draft, end: fromTime(e.target.value) })}
                className="w-40 rounded-xl border border-gray-200 bg-white px-3 py-2 focus:border-brand focus:outline-none" />
            </label>
            <label className="grid items-center gap-2 py-3 sm:grid-cols-[120px_1fr]">
              <span className="text-sm font-medium text-gray-500 sm:text-right">{ui("Friends see")}</span>
              <span className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={draft.isPublic} onChange={(e) => setDraft({ ...draft, isPublic: e.target.checked })} />
                {ui("Show the name to friends ")}<span className="text-gray-500">{ui("(otherwise they only see “Busy”)")}</span>
              </span>
            </label>
          </div>

          {draft.end <= draft.start && <p role="alert" className="text-sm text-brand">{ui("End time must be after the start time.")}</p>}
          {error && <p role="alert" className="text-sm text-brand">{ui(error)}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" disabled={draft.end <= draft.start || !draft.weekdays.length} className="btn-primary">{ui("Save")}</button>
            <button type="button" onClick={() => { setDraft(null); setError(""); }} className="btn-secondary">{ui("Cancel")}</button>
            {Object.keys(draft.ids).length > 0 && (
              <button type="button" onClick={() => void remove()} className="btn-ghost ml-auto text-brand">
                {Object.keys(draft.ids).length > 1 ? ui("Delete all {0} days", {0: Object.keys(draft.ids).length}) : ui("Delete")}
              </button>
            )}
          </div>
        </form>
      )}

      {/* The week grid (scrolls sideways on small phones) */}
      <div className="card overflow-x-auto p-3">
        <div className="grid min-w-[640px] grid-cols-[52px_repeat(7,minmax(0,1fr))]">
          <div />
          {days.map((day) => (
            <div key={day.toISOString()} className="pb-2 text-center">
              <span className="block text-xs text-gray-500">{ui(WEEKDAYS[day.getDay()])}</span>
              <span className={`mx-auto grid h-8 w-8 place-items-center rounded-full text-sm font-bold ${
                sameDay(day, today) ? "bg-brand text-on-brand" : ""}`}>{day.getDate()}</span>
            </div>
          ))}

          {/* hour labels */}
          <div className="relative" style={{ height: toPx(DAY_END) }}>
            {hours.slice(0, -1).map((h) => (
              <span key={h} className="absolute -translate-y-1/2 text-[11px] text-gray-400" style={{ top: toPx(h) }}>
                {minutesLabel(h, language)}
              </span>
            ))}
          </div>

          {days.map((day) => {
            const weekday = day.getDay();
            const mine = blocks.filter((b) => b.weekday === weekday);
            const dayEvents = events.filter((e) => sameDay(new Date(e.starts_at), day));
            return (
              <div key={day.toISOString()} role="presentation"
                className="relative cursor-crosshair touch-none border-l border-gray-100"
                style={{ height: toPx(DAY_END), backgroundImage: "linear-gradient(var(--color-gray-100) 1px, transparent 1px)", backgroundSize: `100% ${HOUR_PX}px` }}
                onPointerDown={(e) => startDrag(weekday, e)} onPointerMove={moveDrag} onPointerUp={endDrag}>
                {mine.map((b) => (
                  <button key={b.id} type="button"
                    onClick={() => openBlock(b)}
                    className="absolute inset-x-1 overflow-hidden rounded-lg bg-ink/90 px-1.5 py-1 text-left text-[11px] leading-tight text-paper hover:bg-ink"
                    style={{ top: toPx(Math.max(b.start_min, DAY_START)), height: Math.max(18, toPx(Math.min(b.end_min, DAY_END)) - toPx(Math.max(b.start_min, DAY_START))) }}>
                    <span className="block truncate font-semibold">{b.title}</span>
                    <span className="block truncate opacity-75">{rangeLabel(b.start_min, b.end_min, language)}{b.is_public ? "" : ui(" · private")}</span>
                  </button>
                ))}
                {dayEvents.map((e) => {
                  const start = new Date(e.starts_at);
                  const min = start.getHours() * 60 + start.getMinutes();
                  return (
                    <Link key={e.id} href="/sports#events"
                      className="absolute inset-x-1 overflow-hidden rounded-lg border-l-4 border-brand bg-brand-soft px-1.5 py-1 text-[11px] leading-tight text-brand-dark"
                      style={{ top: toPx(Math.max(min, DAY_START)), height: Math.max(18, toPx(Math.min(min + EVENT_MINUTES, DAY_END)) - toPx(Math.max(min, DAY_START))) }}>
                      <span className="block truncate font-semibold">{e.title}</span>
                      <span className="block truncate">{e.sport}{ui("· going")}</span>
                    </Link>
                  );
                })}
                {drag && drag.weekday === weekday && (
                  <div className="pointer-events-none absolute inset-x-1 rounded-lg bg-brand/25 ring-2 ring-brand"
                    style={{ top: toPx(drag.from), height: toPx(drag.to) - toPx(drag.from) }}>
                    <span className="block px-1.5 py-1 text-[11px] font-semibold text-ink">{rangeLabel(drag.from, drag.to, language)}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const toTime = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const fromTime = (value: string) => { const [h, m] = value.split(":").map(Number); return h * 60 + m; };
