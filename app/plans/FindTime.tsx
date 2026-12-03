"use client";

import { useLanguage } from "@/components/LanguageProvider";

import { useEffect, useMemo, useState } from "react";
import { useSupabase } from "@/lib/supabase/client";
import AddToCalendar from "@/components/AddToCalendar";
import Avatar from "@/components/Avatar";
import {
  DAY_END, DAY_START, EVENT_MINUTES, WEEKDAYS, addDays, blockOn, freeSlots, mergeBusy, rangeLabel, sameDay, type Block,
} from "@/lib/schedule";
import type { Friend, MyEvent } from "./usePlans";

type Person = { id: string; name: string; busy: { start: number; end: number; label: string | null }[] };
const DURATIONS = [30, 60, 120];

// Pick friends, a day and how long; see when everyone's free.
// Uses everyone's weekly classes plus sports games they're going to.
export default function FindTime({ blocks, events, friends, onAddFriends }: {
  blocks: Block[];
  events: MyEvent[];
  friends: Friend[];
  onAddFriends: () => void;
}) {
  const { t: ui, language, locale } = useLanguage();
  const supabase = useSupabase();
  const [picked, setPicked] = useState<string[]>([]);
  const [minutes, setMinutes] = useState(60);
  const [dayOffset, setDayOffset] = useState(0);
  const [friendBusy, setFriendBusy] = useState<Record<string, Person["busy"]>>({});
  const [chosen, setChosen] = useState<{ start: number; end: number } | null>(null);
  const [error, setError] = useState("");

  const day = useMemo(() => { const d = addDays(new Date(), dayOffset); d.setHours(0, 0, 0, 0); return d; }, [dayOffset]);

  // Load the picked friends' busy times for this day
  useEffect(() => {
    if (!picked.length) return;
    let ignore = false;
    (async () => {
      const [classes, games] = await Promise.all([
        supabase.rpc("friend_schedules", { p_friend_ids: picked }),
        supabase.rpc("friend_event_busy", {
          p_friend_ids: picked, p_from: day.toISOString(), p_to: addDays(day, 1).toISOString(),
        }),
      ]);
      if (ignore) return;
      if (classes.error) { setError("Could not load friends' schedules."); return; }
      setError("");
      const map: Record<string, Person["busy"]> = Object.fromEntries(picked.map((id) => [id, []]));
      type FriendBlock = { user_id: string; weekday: number; start_min: number; end_min: number; title: string | null;
        on_date?: string | null; starts_on?: string | null; repeat_until?: string | null };
      for (const b of (classes.data ?? []) as FriendBlock[]) {
        if (blockOn(b, day)) map[b.user_id]?.push({ start: b.start_min, end: b.end_min, label: b.title });
      }
      for (const g of (games.data ?? []) as { user_id: string; starts_at: string; title: string }[]) {
        const s = new Date(g.starts_at);
        const min = s.getHours() * 60 + s.getMinutes();
        map[g.user_id]?.push({ start: min, end: Math.min(min + EVENT_MINUTES, 1440), label: g.title });
      }
      setFriendBusy(map);
    })();
    return () => { ignore = true; };
  }, [supabase, picked, day]);

  const me: Person = {
    id: "me",
    name: ui("You"),
    busy: [
      ...blocks.filter((b) => blockOn(b, day)).map((b) => ({ start: b.start_min, end: b.end_min, label: b.title })),
      ...events.filter((e) => sameDay(new Date(e.starts_at), day)).map((e) => {
        const s = new Date(e.starts_at);
        const min = s.getHours() * 60 + s.getMinutes();
        return { start: min, end: Math.min(min + EVENT_MINUTES, 1440), label: e.title };
      }),
    ],
  };
  const people: Person[] = [me, ...picked.map((id) => {
    const f = friends.find((x) => x.friend_id === id);
    return { id, name: f?.display_name || f?.username || ui("Friend"), busy: friendBusy[id] ?? [] };
  })];

  const now = new Date();
  const notBefore = dayOffset === 0 ? now.getHours() * 60 + now.getMinutes() : DAY_START;
  const everyoneBusy = mergeBusy(people.flatMap((p) => p.busy));
  const slots = freeSlots(everyoneBusy, minutes, notBefore);
  const nowMin = dayOffset === 0 && notBefore > DAY_START && notBefore < DAY_END ? notBefore : null;

  if (friends.length === 0) {
    return (
      <div className="card px-6 py-12 text-center">
        <p className="font-semibold">{ui("Add a friend first")}</p>
        <p className="muted mt-1">{ui("Once they accept, you can see when you’re both free.")}</p>
        <button type="button" onClick={onAddFriends} className="btn-primary mt-4">{ui("Add friends")}</button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="card space-y-4 p-5">
        <div>
          <p className="mb-2 text-sm font-semibold">{ui("With")}</p>
          <div className="flex flex-wrap gap-2">
            {friends.map((f) => {
              const on = picked.includes(f.friend_id);
              return (
                <button key={f.friend_id} type="button" aria-pressed={on}
                  onClick={() => { setChosen(null); setPicked(on ? picked.filter((p) => p !== f.friend_id) : [...picked, f.friend_id]); }}
                  className={`chip gap-2 pl-1.5 ${on ? "chip-on" : ""}`}>
                  <Avatar name={f.display_name || f.username} userId={f.friend_id} size="sm" />
                  {f.display_name || f.username}
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex flex-wrap gap-6">
          <div>
            <p className="mb-2 text-sm font-semibold">{ui("How long")}</p>
            <div className="inline-flex rounded-full bg-gray-100 p-1">
              {DURATIONS.map((d) => (
                <button key={d} type="button" aria-pressed={minutes === d} onClick={() => { setMinutes(d); setChosen(null); }}
                  className={`rounded-full px-3.5 py-1 text-sm font-semibold ${minutes === d ? "bg-white text-ink shadow-sm" : "text-gray-500"}`}>
                  {d < 60 ? ui("{0}m", { 0: d }) : ui("{0}h", { 0: d / 60 })}
                </button>
              ))}
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <p className="mb-2 text-sm font-semibold">{ui("Day")}</p>
            <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
              {Array.from({ length: 7 }, (_, i) => addDays(new Date(), i)).map((d, i) => (
                <button key={i} type="button" aria-pressed={dayOffset === i} onClick={() => { setDayOffset(i); setChosen(null); }}
                  className={`chip shrink-0 flex-col px-3 py-1 leading-tight ${dayOffset === i ? "chip-on" : ""}`}>
                  <span className="text-[11px] opacity-70">{i === 0 ? ui("Today") : ui(WEEKDAYS[d.getDay()])}</span>
                  <span className="font-bold">{d.getDate()}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {error && <p role="alert" className="text-sm text-danger">{ui(error)}</p>}

      <div className="space-y-5">
        {/* Timeline: each person's busy times, then the shared free times, on an hourly grid */}
        <section className="card overflow-x-auto p-5">
          <div className="min-w-[640px] space-y-2">
            <div className="flex items-end gap-2">
              <span className="w-28 shrink-0" />
              <div className="relative h-4 flex-1 text-[11px] text-gray-500">
                {HOURS.map((h, i) => (
                  <span key={h} className="absolute top-0 whitespace-nowrap"
                    style={{ left: `${pct(h * 60)}%`, transform: i === 0 ? "none" : i === HOURS.length - 1 ? "translateX(-100%)" : "translateX(-50%)" }}>
                    {hourLabel(h, language)}
                  </span>
                ))}
              </div>
            </div>
            {people.map((p) => (
              <Row key={p.id} label={p.name} avatar={p.id === "me" ? null : p.name} avatarId={p.id === "me" ? null : p.id} nowMin={nowMin}>
                {p.busy.map((b, i) => (
                  <Bar key={i} start={b.start} end={b.end} className="bg-gray-400/70" title={b.label ?? ui("Busy")} />
                ))}
              </Row>
            ))}
            <Row label={ui("Everyone")} strong nowMin={nowMin}>
              {freeSlots(everyoneBusy, 15, notBefore).map((s) => (
                <Bar key={s.start} start={s.start} end={s.end} className="bg-green-500/80" title={ui("Everyone’s free")} showTime />
              ))}
              {chosen && <Bar start={chosen.start} end={chosen.end} className="bg-ink ring-2 ring-paper" title={ui("Your pick")} />}
            </Row>
            <div className="ml-30 flex flex-wrap gap-4 pt-1 text-xs text-gray-500">
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-4 rounded bg-gray-400/70" />{ui("Busy")}</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-4 rounded bg-green-500/80" />{ui("Everyone’s free")}</span>
              {nowMin !== null && <span className="inline-flex items-center gap-1.5"><span className="h-3 w-0.5 rounded bg-brand" />{ui("Now")}</span>}
            </div>
          </div>
          <p className="muted mt-3">{ui("Friends see “Busy” unless someone chose to show a class name.")}</p>
        </section>

        <section className="card p-5">
          <h2 className="section-title">{picked.length ? ui("Everyone’s free") : ui("You’re free")}</h2>
          <p className="muted">{day.toLocaleDateString(locale, { weekday: "long", month: "short", day: "numeric" })}</p>
          {slots.length === 0 ? (
            <p className="mt-3 text-sm">{ui("No {0} gap that works for everyone. Try another day or a shorter time.", {0: minutes < 60 ? ui("{0}-minute", {0: minutes}) : ui("{0}-hour", {0: minutes / 60})})}</p>
          ) : (
            <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {slots.map((slot) => {
                const pick = { start: slot.start, end: slot.start + minutes };
                const active = chosen?.start === pick.start;
                return (
                  <li key={slot.start}>
                    <button type="button" aria-pressed={active} onClick={() => setChosen(pick)}
                      className={`flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left text-sm transition ${
                        active ? "bg-ink text-paper" : "bg-gray-50 hover:bg-gray-100"}`}>
                      <span className="font-semibold">{rangeLabel(slot.start, slot.end, language)}</span>
                      <span className={active ? "opacity-70" : "text-gray-500"}>{ui("{0}h{1} open", {0: Math.floor((slot.end - slot.start) / 60), 1: (slot.end - slot.start) % 60 ? ui(" {0}m", {0: (slot.end - slot.start) % 60}) : ""})}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {chosen && (
            <div className="mt-4 space-y-2 rounded-2xl bg-brand-soft p-4 sm:max-w-md">
              <p className="text-sm font-bold text-brand-dark">{ui("New plan · ")}{rangeLabel(chosen.start, chosen.end, language)}</p>
              <p className="text-sm text-gray-700">{ui("With ")}{people.slice(1).map((p) => p.name).join(", ") || ui("just you")}</p>
              <AddToCalendar event={{
                title: ui("Plan with {0}", {0: people.slice(1).map((p) => p.name).join(", ") || ui("Friends")}),
                start: new Date(day.getTime() + chosen.start * 60_000).toISOString(),
                durationMinutes: minutes,
              }} />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

const HOURS = Array.from({ length: (DAY_END - DAY_START) / 60 + 1 }, (_, i) => DAY_START / 60 + i);
const pct = (min: number) => ((min - DAY_START) / (DAY_END - DAY_START)) * 100;

// Short hour labels so every hour fits: "8am", "12pm" / "8시", "13시".
function hourLabel(hour: number, language: "en" | "ko") {
  if (language === "ko") return `${hour}시`;
  return `${hour % 12 === 0 ? 12 : hour % 12}${hour < 12 ? "am" : "pm"}`;
}

function Row({ label, avatar, avatarId, strong, nowMin, children }: {
  label: string; avatar?: string | null; avatarId?: string | null; strong?: boolean; nowMin: number | null; children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className={`flex w-28 shrink-0 items-center gap-1.5 truncate text-sm ${strong ? "font-bold" : ""}`}>
        {avatar && <Avatar name={avatar} userId={avatarId} size="sm" />}{label}
      </span>
      <div className="relative h-9 flex-1 overflow-hidden rounded-lg bg-gray-50 ring-1 ring-gray-200">
        {/* Hour lines (solid) and half-hour lines (faint) */}
        {HOURS.slice(1, -1).map((h) => (
          <span key={h} aria-hidden className="absolute inset-y-0 w-px bg-gray-200" style={{ left: `${pct(h * 60)}%` }} />
        ))}
        {HOURS.slice(0, -1).map((h) => (
          <span key={`${h}-half`} aria-hidden className="absolute inset-y-0 w-px bg-gray-200/50" style={{ left: `${pct(h * 60 + 30)}%` }} />
        ))}
        {children}
        {nowMin !== null && <span aria-hidden className="absolute inset-y-0 z-10 w-0.5 bg-brand" style={{ left: `${pct(nowMin)}%` }} />}
      </div>
    </div>
  );
}

function Bar({ start, end, className, title, showTime }: { start: number; end: number; className: string; title: string; showTime?: boolean }) {
  const { language } = useLanguage();
  const s = Math.max(start, DAY_START);
  const e = Math.min(end, DAY_END);
  if (e <= s) return null;
  return (
    <span title={`${title}: ${rangeLabel(start, end, language)}`}
      className={`absolute inset-y-1 flex items-center overflow-hidden rounded-md px-1.5 ${className}`}
      style={{ left: `${pct(s)}%`, width: `${pct(e) - pct(s)}%` }}>
      {showTime && e - s >= 120 && (
        <span className="truncate text-[11px] font-semibold text-white">{rangeLabel(start, end, language)}</span>
      )}
    </span>
  );
}
