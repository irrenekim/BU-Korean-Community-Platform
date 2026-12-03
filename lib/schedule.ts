// Helpers for weekly schedules and "when is everyone free?"
// Times are minutes after midnight (600 = 10:00 AM). Weekdays: 0 = Sunday … 6 = Saturday.

export type Block = {
  id?: number; title: string | null; weekday: number; start_min: number; end_min: number; is_public?: boolean;
  // Calendar-style details (null/undefined on older weekly-only blocks)
  on_date?: string | null; starts_on?: string | null; repeat_until?: string | null; location?: string | null; notes?: string | null;
  color?: string | null;
};

// "2026-12-03" in the person's own time zone.
export function ymd(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function fromYmd(value: string) {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d);
}

// Does this block happen on this date? One-time blocks match their date;
// repeating ones match their weekday between their first and last date.
export function blockOn(block: Pick<Block, "weekday" | "on_date" | "starts_on" | "repeat_until">, date: Date) {
  const key = ymd(date);
  if (block.on_date) return block.on_date === key;
  if (block.weekday !== date.getDay()) return false;
  if (block.starts_on && key < block.starts_on) return false;
  if (block.repeat_until && key > block.repeat_until) return false;
  return true;
}

export type Repeat = "never" | "weekly" | "weekdays" | "daily";
export type EventDraft = {
  title: string; allDay: boolean; date: string; start: number; end: number;
  repeat: Repeat; days: number[]; until: string | null; location: string; notes: string; isPublic: boolean;
  color: string | null; // null = automatic (from the class name)
  // An older weekly class with no start date repeats every week, past and future.
  // Saving keeps it that way unless the start date is changed.
  openStart?: boolean;
};

export function repeatDays(draft: Pick<EventDraft, "repeat" | "days" | "date">) {
  if (draft.repeat === "never") return [fromYmd(draft.date).getDay()];
  if (draft.repeat === "weekdays") return [1, 2, 3, 4, 5];
  if (draft.repeat === "daily") return [0, 1, 2, 3, 4, 5, 6];
  return draft.days;
}

// One database row per weekday (one row for a one-time event).
export function draftRows(draft: EventDraft) {
  const once = draft.repeat === "never";
  return repeatDays(draft).map((weekday) => ({
    weekday,
    title: draft.title.trim(),
    start_min: draft.allDay ? 0 : draft.start,
    end_min: draft.allDay ? 1440 : draft.end,
    is_public: draft.isPublic,
    on_date: once ? draft.date : null,
    starts_on: once || draft.openStart ? null : draft.date,
    repeat_until: once ? null : draft.until,
    location: draft.location.trim() || null,
    notes: draft.notes.trim() || null,
    color: draft.color,
  }));
}

// Turn saved rows (one series) back into the form's draft.
// fallbackDate (the day that was tapped) fills the date for classes saved without one.
export function seriesDraft(series: Block[], fallbackDate: string): EventDraft {
  const first = series[0];
  const days = [...new Set(series.map((b) => b.weekday))].sort();
  const repeat: Repeat = first.on_date ? "never"
    : days.length === 7 ? "daily"
    : days.length === 5 && days.every((d) => d >= 1 && d <= 5) ? "weekdays" : "weekly";
  return {
    title: first.title ?? "", allDay: first.start_min === 0 && first.end_min === 1440,
    date: first.on_date ?? first.starts_on ?? fallbackDate,
    start: first.start_min === 0 && first.end_min === 1440 ? 600 : first.start_min,
    end: first.start_min === 0 && first.end_min === 1440 ? 660 : first.end_min,
    repeat, days, until: first.repeat_until ?? null, location: first.location ?? "", notes: first.notes ?? "", isPublic: Boolean(first.is_public),
    color: first.color ?? null,
    openStart: !first.on_date && !first.starts_on,
  };
}

// Blocks that belong together: same name, times, visibility and dates.
export function sameSeries(a: Block, b: Block) {
  return a.title === b.title && a.start_min === b.start_min && a.end_min === b.end_min && Boolean(a.is_public) === Boolean(b.is_public)
    && (a.on_date ?? null) === (b.on_date ?? null) && (a.starts_on ?? null) === (b.starts_on ?? null)
    && (a.repeat_until ?? null) === (b.repeat_until ?? null) && (a.location ?? null) === (b.location ?? null);
}
export type Busy = { start: number; end: number; label?: string | null; kind: "class" | "event" };

export const DAY_START = 8 * 60;   // calendar shows 8 AM …
export const DAY_END = 23 * 60;    // … to 11 PM
export const EVENT_MINUTES = 120;  // sports events count as 2 hours busy
export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function minutesLabel(min: number, language: "en" | "ko" = "en") {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  const suffix = h < 12 ? "AM" : "PM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  if (language === "ko") return `${h < 12 ? "오전" : "오후"} ${h12}${m ? `:${String(m).padStart(2, "0")}` : "시"}`;
  return m ? `${h12}:${String(m).padStart(2, "0")} ${suffix}` : `${h12} ${suffix}`;
}

export function rangeLabel(start: number, end: number, language: "en" | "ko" = "en") {
  return `${minutesLabel(start, language)} – ${minutesLabel(end, language)}`;
}

// Sunday 00:00 of the week containing `date`
export function startOfWeek(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - d.getDay());
  return d;
}

export function addDays(date: Date, days: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

// A dated event (ISO start) → busy minutes on its own day
export function eventToBusy(startIso: string, label?: string | null): { date: Date; busy: Busy } {
  const start = new Date(startIso);
  const min = start.getHours() * 60 + start.getMinutes();
  return { date: start, busy: { start: min, end: Math.min(min + EVENT_MINUTES, 24 * 60), label, kind: "event" } };
}

// Join overlapping busy times: [9–10, 9:30–11] → [9–11]
export function mergeBusy(list: { start: number; end: number }[]) {
  const sorted = [...list].sort((a, b) => a.start - b.start);
  const out: { start: number; end: number }[] = [];
  for (const item of sorted) {
    const last = out[out.length - 1];
    if (last && item.start <= last.end) last.end = Math.max(last.end, item.end);
    else out.push({ ...item });
  }
  return out;
}

// Gaps of at least `minutes` between DAY_START and DAY_END where nobody is busy.
// `notBefore` skips times that already passed today.
export function freeSlots(busy: { start: number; end: number }[], minutes: number, notBefore = DAY_START) {
  const merged = mergeBusy(busy);
  const slots: { start: number; end: number }[] = [];
  let cursor = Math.max(DAY_START, Math.ceil(notBefore / 30) * 30);
  for (const b of merged) {
    if (b.end <= cursor) continue;
    if (b.start - cursor >= minutes) slots.push({ start: cursor, end: b.start });
    cursor = Math.max(cursor, b.end);
  }
  if (DAY_END - cursor >= minutes) slots.push({ start: cursor, end: DAY_END });
  return slots;
}
