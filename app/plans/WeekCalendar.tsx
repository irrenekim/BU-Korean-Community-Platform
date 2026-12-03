"use client";

import { useLanguage } from "@/components/LanguageProvider";

import Link from "next/link";
import { useRef, useState, type PointerEvent } from "react";
import { useSupabase } from "@/lib/supabase/client";
import {
  DAY_END, DAY_START, EVENT_MINUTES, WEEKDAYS, addDays, blockOn, draftRows, minutesLabel, rangeLabel, sameDay, sameSeries,
  seriesDraft, startOfWeek, ymd, type Block, type EventDraft,
} from "@/lib/schedule";
import EventForm from "@/components/EventForm";
import { colorFor, courseKey } from "@/lib/eventColors";
import type { MyEvent } from "./usePlans";

const HOUR_PX = 44;
const SNAP = 15;
const toPx = (min: number) => ((min - DAY_START) / 60) * HOUR_PX;

// One activity can repeat on several days. Each day is its own row in the database,
// so `ids` maps the days already saved to their row ids.
type Draft = { key: number; ids: Record<number, number>; form: EventDraft };
const newForm = (date: Date, start: number, end: number): EventDraft => ({
  title: "", allDay: false, date: ymd(date), start, end, repeat: "weekly", days: [date.getDay()], until: null, location: "", notes: "", isPublic: false, color: null,
});
// Columns that only exist once the calendar-details database file has been run.
const DETAIL_KEYS = ["on_date", "starts_on", "repeat_until", "location", "notes", "color"] as const;

// Your week: classes and anything busy repeat every week; sports events you
// RSVP'd to show on their date. Drag on an empty time to add something.
// `store` lets the practice page keep its own sample events instead of saving to the database.
export type WeekStore = {
  saveSeries: (oldIds: number[], rows: ReturnType<typeof draftRows>) => void;
  deleteBlocks: (ids: number[]) => void;
  recolor: (ids: number[], color: string) => void;
};

// Plans made with friends (shown in the theme color, like "New plan").
export type CalendarPlan = { id: string; title: string; date: Date; start: number; end: number };

export default function WeekCalendar({ blocks, events, onChange, detailsReady = true, store, plans = [] }: {
  blocks: Block[];
  events: MyEvent[];
  onChange: () => void;
  detailsReady?: boolean;
  store?: WeekStore;
  plans?: CalendarPlan[];
}) {
  const { t: ui, language, locale } = useLanguage();
  const supabase = useSupabase();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [drag, setDrag] = useState<{ weekday: number; from: number; to: number } | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState("");
  const dragging = useRef(false);
  const formKey = useRef(0); // fresh form state each time the form opens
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
    const date = addDays(weekStart, (drag.weekday + 7 - weekStart.getDay()) % 7);
    setDraft({ key: ++formKey.current, ids: {}, form: newForm(date, drag.from, Math.min(drag.to, DAY_END)) });
    setDrag(null);
  }

  // Opening a block also picks up the same activity on its other days
  // (same name, times, visibility and dates), so Mon/Wed/Fri classes edit together.
  function openBlock(block: Block, day: Date) {
    const series = blocks.filter((b) => b.id && sameSeries(b, block));
    setError("");
    setDraft({ key: ++formKey.current, ids: Object.fromEntries(series.map((b) => [b.weekday, b.id as number])), form: seriesDraft(series, ymd(day)) });
  }

  async function save(form: EventDraft) {
    if (!draft) return;
    setError("");
    const rows = draftRows(form).map((row) => {
      if (detailsReady) return row;
      const plain: Record<string, unknown> = { ...row };
      DETAIL_KEYS.forEach((key) => delete plain[key]);
      return plain as typeof row;
    });
    // A chosen color is linked: every other event of the same class gets it too.
    const linked = form.color && detailsReady
      ? blocks.filter((b) => b.id && !Object.values(draft.ids).includes(b.id) && courseKey(b.title) === courseKey(form.title) && b.color !== form.color).map((b) => b.id as number)
      : [];
    if (store) {
      store.saveSeries(Object.values(draft.ids), rows);
      if (linked.length && form.color) store.recolor(linked, form.color);
      setDraft(null);
      return onChange();
    }
    if (linked.length && form.color) await supabase.from("schedule_blocks").update({ color: form.color }).in("id", linked);
    const kept = rows.filter((r) => draft.ids[r.weekday]);
    const added = rows.filter((r) => !draft.ids[r.weekday]);
    const dropped = Object.keys(draft.ids).map(Number).filter((d) => !rows.some((r) => r.weekday === d));
    const results = await Promise.all([
      ...kept.map((r) => supabase.from("schedule_blocks").update(r).eq("id", draft.ids[r.weekday])),
      ...(added.length ? [supabase.from("schedule_blocks").insert(added)] : []),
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
    if (store) {
      store.deleteBlocks(ids);
      setDraft(null);
      return onChange();
    }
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
        <button type="button" onClick={() => { setError(""); setDraft({ key: ++formKey.current, ids: {}, form: newForm(today, 600, 660) }); }}
          className="btn-primary">{ui("Add a class")}</button>
      </div>
      <p className="muted">{ui("Drag to add a weekly activity.")}</p>

      {draft && (
        <EventForm key={draft.key} initial={draft.form} editing={Object.keys(draft.ids).length > 0} count={Object.keys(draft.ids).length}
          linkedColor={(title) => (title.trim() ? colorFor({ title, color: null }, blocks) : null)}
          detailsReady={detailsReady} error={error} onSubmit={(form) => void save(form)}
          onCancel={() => { setDraft(null); setError(""); }} onDelete={Object.keys(draft.ids).length ? () => void remove() : undefined} />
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
            const mine = blocks.filter((b) => blockOn(b, day));
            const dayEvents = events.filter((e) => sameDay(new Date(e.starts_at), day));
            return (
              <div key={day.toISOString()} role="presentation"
                className="relative cursor-crosshair touch-none border-l border-gray-100"
                style={{ height: toPx(DAY_END), backgroundImage: "linear-gradient(var(--color-gray-100) 1px, transparent 1px)", backgroundSize: `100% ${HOUR_PX}px` }}
                onPointerDown={(e) => startDrag(weekday, e)} onPointerMove={moveDrag} onPointerUp={endDrag}>
                {mine.map((b) => (
                  <button key={b.id} type="button"
                    onClick={() => openBlock(b, day)}
                    className={`ev ev-${colorFor(b, blocks)} absolute inset-x-1 overflow-hidden rounded-lg py-1 pl-2.5 pr-1.5 text-left text-[11px] leading-tight transition hover:brightness-[0.97]`}
                    style={{ top: toPx(Math.max(b.start_min, DAY_START)), height: Math.max(18, toPx(Math.min(b.end_min, DAY_END)) - toPx(Math.max(b.start_min, DAY_START))) }}>
                    <span className="block truncate font-semibold">{b.title}</span>
                    <span className="block truncate opacity-75">{b.start_min === 0 && b.end_min === 1440 ? ui("All day") : rangeLabel(b.start_min, b.end_min, language)}{b.is_public ? "" : ui(" · private")}</span>
                    {b.location && <span className="block truncate opacity-75">{b.location}</span>}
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
                {plans.filter((p) => sameDay(p.date, day)).map((p) => (
                  <div key={p.id} className="absolute inset-x-1 overflow-hidden rounded-lg bg-brand px-1.5 py-1 text-[11px] leading-tight text-on-brand shadow-sm"
                    style={{ top: toPx(Math.max(p.start, DAY_START)), height: Math.max(18, toPx(Math.min(p.end, DAY_END)) - toPx(Math.max(p.start, DAY_START))) }}>
                    <span className="block truncate font-bold">{p.title}</span>
                    <span className="block truncate opacity-80">{rangeLabel(p.start, p.end, language)}</span>
                  </div>
                ))}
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
