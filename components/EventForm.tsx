"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { WEEKDAYS, fromYmd, repeatDays, type EventDraft, type Repeat } from "@/lib/schedule";
import { COLOR_NAMES, EVENT_COLORS, autoColor, courseKey, courseLabel, isEventColor, type EventColor } from "@/lib/eventColors";

// "Add to your week", laid out like a calendar app's event card:
// title, then All-day / Starts / Ends / Repeat / End repeat, then Location, Friends see, Notes.
export default function EventForm({ initial, editing, count, detailsReady = true, error, onSubmit, onCancel, onDelete, linkedColor }: {
  initial: EventDraft;
  // The color other events of the same class already use (so the picker shows it), if any.
  linkedColor?: (title: string) => EventColor | null;
  editing: boolean;
  count: number;
  detailsReady?: boolean; // false until the newer database file has been run
  error?: string;
  onSubmit: (draft: EventDraft) => void;
  onCancel: () => void;
  onDelete?: () => void;
}) {
  const { t: ui, locale } = useLanguage();
  const [draft, setDraft] = useState<EventDraft>(detailsReady ? initial : { ...initial, repeat: initial.repeat === "never" ? "weekly" : initial.repeat });
  const set = (change: Partial<EventDraft>) => setDraft((d) => ({ ...d, ...change }));
  const badTime = !draft.allDay && draft.end <= draft.start;
  const noDays = draft.repeat === "weekly" && draft.days.length === 0;
  const badUntil = draft.repeat !== "never" && draft.until !== null && draft.until < draft.date;
  const shownColor: EventColor = isEventColor(draft.color) ? draft.color : linkedColor?.(draft.title) ?? autoColor(draft.title);
  const classLabel = courseLabel(draft.title);
  const isClass = courseKey(draft.title) !== draft.title.trim().toLowerCase();
  const dateLabel = fromYmd(draft.date).toLocaleDateString(locale, { weekday: "short", month: "short", day: "numeric", year: "numeric" });

  const repeats: [Repeat, string][] = [
    ...(detailsReady ? [["never", "Never"] as [Repeat, string]] : []),
    ["weekly", "Every week"], ["weekdays", "Every weekday (Mon–Fri)"], ["daily", "Every day"],
  ];

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft.title.trim() || badTime || noDays || badUntil) return;
    onSubmit(draft);
  }

  function changeRepeat(repeat: Repeat) {
    // Switching to "Every week" starts with the day of the start date picked.
    set({ repeat, days: repeat === "weekly" && draft.days.length === 0 ? [fromYmd(draft.date).getDay()] : draft.days });
  }

  return (
    <form onSubmit={submit} className="card space-y-4 p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="section-title">{editing ? ui("Edit") : ui("Add to your week")}</h3>
        <button type="button" aria-label={ui("Close")} onClick={onCancel} className="grid h-8 w-8 place-items-center rounded-full text-lg text-gray-500 hover:bg-gray-100 hover:text-ink">×</button>
      </div>

      <input autoFocus required maxLength={80} value={draft.title} onChange={(e) => set({ title: e.target.value })} aria-label={ui("What is it?")}
        placeholder={ui("New event, e.g. CS 111 lecture")} style={{ boxShadow: "inset 5px 0 0 var(--ev-line)" }}
        className={`ev-${shownColor} w-full rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-lg font-semibold placeholder:font-medium placeholder:text-gray-400 focus:border-brand focus:bg-white focus:outline-none`} />

      <div className="divide-y divide-gray-100 rounded-2xl bg-gray-50 px-4">
        <Row label={ui("All-day")}>
          <Switch on={draft.allDay} onChange={(allDay) => set({ allDay })} label={ui("All-day")} />
        </Row>
        <Row label={ui("Starts")}>
          {detailsReady && <input type="date" required value={draft.date} onChange={(e) => e.target.value && set({ date: e.target.value, openStart: false })} className={field} aria-label={ui("Start date")} />}
          {!draft.allDay && <input type="time" step={300} required value={toTime(draft.start)} onChange={(e) => set({ start: fromTime(e.target.value) })} className={field} aria-label={ui("Start time")} />}
          {draft.allDay && !detailsReady && <span className="text-sm text-gray-500">{ui("All day")}</span>}
        </Row>
        <Row label={ui("Ends")}>
          {detailsReady && <span className="px-1 text-sm text-gray-500">{dateLabel}</span>}
          {!draft.allDay && <input type="time" step={300} required value={toTime(draft.end)} onChange={(e) => set({ end: fromTime(e.target.value) })} className={field} aria-label={ui("End time")} />}
        </Row>
        <Row label={ui("Repeat")}>
          <select value={draft.repeat} onChange={(e) => changeRepeat(e.target.value as Repeat)} className={field}>
            {repeats.map(([value, label]) => <option key={value} value={value}>{ui(label)}</option>)}
          </select>
        </Row>
        {draft.repeat === "weekly" && (
          <Row label={ui("On")}>
            <div role="group" aria-label={ui("Repeats on")} className="flex flex-wrap gap-1.5">
              {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                const on = draft.days.includes(d);
                return (
                  <button key={d} type="button" aria-pressed={on} onClick={() => set({ days: on ? draft.days.filter((x) => x !== d) : [...draft.days, d] })}
                    className={`h-9 min-w-11 rounded-full px-2.5 text-sm font-semibold transition ${on ? "bg-brand text-on-brand" : "bg-white text-gray-600 ring-1 ring-gray-200 hover:ring-gray-300"}`}>
                    {ui(WEEKDAYS[d])}
                  </button>
                );
              })}
            </div>
          </Row>
        )}
        {draft.repeat !== "never" && detailsReady && (
          <Row label={ui("End repeat")}>
            <select value={draft.until ? "date" : "never"} onChange={(e) => set({ until: e.target.value === "date" ? draft.until ?? endOfSemester(draft.date) : null })} className={field}>
              <option value="never">{ui("Never")}</option>
              <option value="date">{ui("On date")}</option>
            </select>
            {draft.until && <input type="date" value={draft.until} min={draft.date} onChange={(e) => set({ until: e.target.value || null })} className={field} aria-label={ui("Last date")} />}
          </Row>
        )}
      </div>

      <div className="divide-y divide-gray-100 rounded-2xl bg-gray-50 px-4">
        {detailsReady && (
          <Row label={ui("Color")}>
            <div role="radiogroup" aria-label={ui("Color")} className="flex flex-wrap items-center gap-1.5">
              {EVENT_COLORS.map((c) => (
                <button key={c} type="button" role="radio" aria-checked={shownColor === c} aria-label={ui(COLOR_NAMES[c])} title={ui(COLOR_NAMES[c])}
                  onClick={() => set({ color: c })}
                  className={`ev-${c} grid h-8 w-8 place-items-center rounded-full transition ${shownColor === c ? "ring-2 ring-ink ring-offset-2 ring-offset-gray-50" : "hover:scale-110"}`}>
                  <span className="ev-dot h-6 w-6 rounded-full" />
                </button>
              ))}
            </div>
            {draft.title.trim() && (
              <span className="w-full text-xs text-gray-500">
                {isClass ? ui("All {0} events share this color.", { 0: classLabel }) : ui("All “{0}” events share this color.", { 0: classLabel })}
              </span>
            )}
          </Row>
        )}
        {detailsReady && (
          <Row label={ui("Location")}>
            <input maxLength={120} value={draft.location} onChange={(e) => set({ location: e.target.value })} placeholder={ui("e.g. CAS 522")} className={`${field} w-full`} />
          </Row>
        )}
        <Row label={ui("Friends see")}>
          <span className="flex flex-wrap items-center gap-2 text-sm">
            <Switch on={draft.isPublic} onChange={(isPublic) => set({ isPublic })} label={ui("Show the name to friends")} />
            {draft.isPublic ? ui("The name, e.g. “{0}”", { 0: draft.title.trim() || ui("CS 111 lecture") }) : ui("Only “Busy”")}
          </span>
        </Row>
        {detailsReady && (
          <Row label={ui("Notes")}>
            <textarea rows={2} maxLength={1000} value={draft.notes} onChange={(e) => set({ notes: e.target.value })} placeholder={ui("Only you can see notes.")} className={`${field} w-full`} />
          </Row>
        )}
      </div>

      {badTime && <p role="alert" className="text-sm text-danger">{ui("End time must be after the start time.")}</p>}
      {noDays && <p role="alert" className="text-sm text-danger">{ui("Pick at least one day.")}</p>}
      {badUntil && <p role="alert" className="text-sm text-danger">{ui("The last date can’t be before the start date.")}</p>}
      {error && <p role="alert" className="text-sm text-danger">{ui(error)}</p>}
      <p className="text-xs text-gray-500">{summary(draft, ui, locale)}</p>

      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={badTime || noDays || badUntil} className="btn-primary">{ui("Save")}</button>
        <button type="button" onClick={onCancel} className="btn-secondary">{ui("Cancel")}</button>
        {onDelete && (
          <button type="button" onClick={onDelete} className="btn-ghost ml-auto text-danger">
            {count > 1 ? ui("Delete all {0} days", { 0: count }) : ui("Delete")}
          </button>
        )}
      </div>
    </form>
  );
}

const field = "rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm focus:border-brand focus:outline-none";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid items-center gap-2 py-2.5 sm:grid-cols-[110px_1fr]">
      <span className="text-sm font-medium text-gray-500 sm:text-right">{label}</span>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

function Switch({ on, onChange, label }: { on: boolean; onChange: (on: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={`relative h-6 w-10 shrink-0 rounded-full transition ${on ? "bg-brand" : "bg-gray-300"}`}>
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-[18px]" : "left-0.5"}`} />
    </button>
  );
}

// "Every Mon and Wed from Dec 3 until May 1" / "Once, on Thu, Dec 3"
function summary(draft: EventDraft, ui: (text: string, values?: Record<string, string | number>) => string, locale: string) {
  const short = (value: string) => fromYmd(value).toLocaleDateString(locale, { month: "short", day: "numeric" });
  if (draft.repeat === "never") return ui("Happens once, on {0}.", { 0: fromYmd(draft.date).toLocaleDateString(locale, { weekday: "long", month: "short", day: "numeric" }) });
  const days = repeatDays(draft).length === 7 ? ui("every day") : repeatDays(draft).sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => ui(WEEKDAYS[d])).join(", ");
  if (draft.openStart) return draft.until ? ui("Repeats on {0}, until {1}.", { 0: days, 1: short(draft.until) }) : ui("Repeats on {0}, every week.", { 0: days });
  return draft.until
    ? ui("Repeats on {0}, from {1} until {2}.", { 0: days, 1: short(draft.date), 2: short(draft.until) })
    : ui("Repeats on {0}, starting {1}.", { 0: days, 1: short(draft.date) });
}

// A sensible "until" to start from: the end of the current BU semester.
function endOfSemester(from: string) {
  const d = fromYmd(from);
  const year = d.getFullYear();
  return d.getMonth() >= 7 ? `${year}-12-20` : `${year}-05-10`;
}

export const toTime = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
export const fromTime = (value: string) => { const [h, m] = value.split(":").map(Number); return h * 60 + m; };
