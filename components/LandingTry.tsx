"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent, type ReactNode } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import Avatar from "@/components/Avatar";
import Icon, { type IconName } from "@/components/icons";
import { REASONS } from "@/components/ReportButton";
import { rangeLabel } from "@/lib/schedule";
import { DAY_FROM, DAY_TO, FRIENDS, MY_BLOCKS, freeWindows, friendBusy, type FriendId, type Span } from "@/lib/tryDemo";

// Front page "Try it": a phone you can actually use, in four short chapters.
// Each chapter's button opens the full practice page (/try) on the matching tab.

type Chapter = "find" | "reply" | "report" | "games" | "big";
const CHAPTERS: { id: Chapter; label: string; title: string; sub: string; hint: string; screen: string; tab: IconName }[] = [
  { id: "find", label: "Find a time", title: "Find a time with friends, in seconds.", sub: "No more group-chat polls.", hint: "Tap a friend or a length, or drag across the timeline.", screen: "Plans", tab: "calendar" },
  { id: "reply", label: "Replies", title: "Reply to anyone.", sub: "Public, or just between the two of you.", hint: "Pick Public or Private, then send.", screen: "Academics", tab: "academics" },
  { id: "report", label: "Report", title: "See something off? Report it.", sub: "It disappears for you right away.", hint: "Report the ad, then change your mind.", screen: "Academics", tab: "academics" },
  { id: "games", label: "Games", title: "Games that fill up, fairly.", sub: "When it’s full, you join the waitlist.", hint: "Join a game, or the waitlist.", screen: "Sports", tab: "sports" },
  { id: "big", label: "Big screen", title: "The whole site, right here.", sub: "Click around. Nothing is saved.", hint: "Post, comment, report, join a game or find a time, all with sample people.", screen: "", tab: "home" },
];

// The practice site, loaded only when the "Big screen" chapter is shown.

// Laptops and up: the demo stays put while you scroll, and scrolling moves through the chapters.
const wideQuery = "(min-width: 1024px)";
function subscribeWide(callback: () => void) {
  const mq = window.matchMedia(wideQuery);
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}
const STEP_VH = 85; // how much scrolling each chapter takes

export default function LandingTry() {
  const { t: ui } = useLanguage();
  const [chapter, setChapter] = useState<Chapter>("find");
  const [view, setView] = useState<"phone" | "big">("big");
  const current = CHAPTERS.find((c) => c.id === chapter)!;
  const wide = useSyncExternalStore(subscribeWide, () => window.matchMedia(wideQuery).matches, () => false);
  const section = useRef<HTMLDivElement>(null);
  const shown = wide ? CHAPTERS : CHAPTERS.filter((c) => c.id !== "big");

  // Which chapter is on screen depends on how far you've scrolled through this section.
  useEffect(() => {
    if (!wide) return;
    function onScroll() {
      const el = section.current;
      if (!el) return;
      const total = el.offsetHeight - window.innerHeight;
      const progress = Math.min(0.999, Math.max(0, -el.getBoundingClientRect().top / total));
      setChapter(CHAPTERS[Math.floor(progress * CHAPTERS.length)].id);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [wide]);

  function go(id: Chapter) {
    const el = section.current;
    if (!wide || !el) return setChapter(id);
    const index = CHAPTERS.findIndex((c) => c.id === id);
    const total = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + ((index + 0.5) / CHAPTERS.length) * total, behavior: "smooth" });
  }

  const big = chapter === "big";
  return (
    <div ref={section} style={wide ? { height: `${CHAPTERS.length * STEP_VH + 100}vh` } : undefined}>
      <div className={wide ? "sticky top-0 flex h-screen flex-col justify-center" : ""}>
        <div className="mb-5 flex gap-2 overflow-x-auto lg:hidden" role="tablist" aria-label={ui("Chapters")}>
          {shown.map((c) => (
            <button key={c.id} type="button" role="tab" aria-selected={chapter === c.id} onClick={() => go(c.id)} className={`chip shrink-0 ${chapter === c.id ? "chip-on" : ""}`}>{ui(c.label)}</button>
          ))}
        </div>
        <div className={`grid items-center gap-8 ${big ? "lg:grid-cols-[220px_1fr_150px]" : "lg:grid-cols-[1fr_340px_1fr]"}`}>
          <div>
            <h3 className={`${big ? "text-[26px]" : "text-[clamp(26px,2.6vw,34px)]"} font-extrabold leading-tight tracking-[-0.03em]`}>
              {ui(current.title)} <span className="text-gray-400">{ui(current.sub)}</span>
            </h3>
            <p className="mt-4 text-gray-600">{ui(current.hint)}</p>
          </div>

          {big ? (
            <div className="mx-auto w-full min-w-0 max-w-[880px]">
              {view === "big" ? (
                <div className="rounded-[26px] bg-white p-2.5 ring-1 ring-gray-200 shadow-[0_20px_50px_rgba(0,0,0,0.08)]">
                  <ScaledApp width={1280} height={768} className="rounded-[18px]" />
                </div>
              ) : (
                <div className="mx-auto w-[320px] rounded-[46px] bg-white p-2.5 ring-1 ring-gray-200 shadow-[0_20px_50px_rgba(0,0,0,0.08)]">
                  <ScaledApp width={390} height={760} className="rounded-[38px]" />
                </div>
              )}
              <p className="mt-2 text-center text-xs text-gray-500">{ui("Practice mode: sample people, nothing is saved.")}</p>
            </div>
          ) : (
            <div className="mx-auto w-[320px] max-w-full">
              <div className="rounded-[46px] bg-white p-2.5 ring-1 ring-gray-200 shadow-[0_20px_50px_rgba(0,0,0,0.08)]">
                <div className={`relative flex ${wide ? "h-[min(600px,72vh)]" : "h-[600px]"} flex-col overflow-hidden rounded-[38px] bg-paper`}>
                  <p className="border-b border-gray-200 py-3 text-center text-[15px] font-bold">{ui(current.screen)}</p>
                  <div className="flex-1 overflow-hidden p-3">
                    {chapter === "find" && <FindChapter />}
                    {chapter === "reply" && <ReplyChapter />}
                    {chapter === "report" && <ReportChapter />}
                    {chapter === "games" && <GamesChapter />}
                  </div>
                  <div className="m-3 mt-0 grid grid-cols-6 rounded-3xl bg-white p-1.5 ring-1 ring-gray-200">
                    {([["home", "Home"], ["academics", "Academics"], ["sports", "Sports"], ["housing", "Housing"], ["calendar", "Plans"], ["settings", "Me"]] as [IconName, string][]).map(([icon, label]) => (
                      <span key={label} className={`flex flex-col items-center gap-0.5 rounded-xl py-1 ${icon === current.tab ? "bg-brand-soft text-brand" : "text-gray-500"}`}>
                        <Icon name={icon} className="h-4 w-4" /><span className="text-[9px] font-bold">{ui(label)}</span>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <p className="mt-2 text-center text-xs text-gray-500">{ui("Example screens with sample people.")}</p>
            </div>
          )}

          <nav aria-label={ui("Chapters")} className="hidden lg:block">
            <ul className="space-y-1">
              {CHAPTERS.map((c) => (
                <li key={c.id}>
                  <button type="button" aria-current={chapter === c.id ? "step" : undefined} onClick={() => go(c.id)}
                    className={`flex w-full items-center justify-end gap-3 rounded-xl px-3 py-2.5 text-right text-[15px] transition ${chapter === c.id ? "font-bold text-ink" : "font-medium text-gray-500 hover:text-ink"}`}>
                    {ui(c.label)}<span className={`h-0.5 rounded-full transition-all ${chapter === c.id ? "w-6 bg-brand" : "w-4 bg-gray-300"}`} />
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="mt-6 flex justify-center">
          {big ? (
            <div className="flex flex-wrap items-center gap-3 rounded-full bg-white p-2 pl-5 ring-1 ring-gray-200">
              <span className="text-sm text-gray-500">{ui("View it on")}</span>
              <span className="inline-flex rounded-full bg-gray-100 p-1">
                {([["phone", "Phone"], ["big", "Big screen"]] as const).map(([id, label]) => (
                  <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}
                    className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${view === id ? "bg-white text-ink shadow-sm" : "text-gray-500 hover:text-ink"}`}>{ui(label)}</button>
                ))}
              </span>
              <Link href="/try" className="rounded-full bg-ink px-5 py-2 text-sm font-bold text-paper">{ui("Open the practice page")} ↗</Link>
            </div>
          ) : (
            <Link href="/try" className="btn-primary px-6 py-3 text-base">{ui("Open the practice page")} →</Link>
          )}
        </div>
      </div>
    </div>
  );
}

// The practice page in a frame of its real size (1280 × 768 for a big screen, 390 × 760 for a phone),
// then shrunk to fit. A frame has its own screen width, so the page lays itself out exactly like it
// does on that device, whatever size your browser window is. Clicks and scrolling still work.
function ScaledApp({ width, height, className = "" }: { width: number; height: number; className?: string }) {
  const { t: ui } = useLanguage();
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / width));
    observer.observe(el);
    return () => observer.disconnect();
  }, [width]);
  return (
    <div ref={box} className={`relative w-full overflow-hidden bg-paper ${className}`} style={{ height: height * scale }}>
      {/* Absolutely placed, so its real (big) width never stretches the page layout */}
      <iframe src="/try" title={ui("Practice page")} loading="lazy"
        className="absolute left-0 top-0 border-0 bg-paper"
        style={{ width, height, transform: `scale(${scale})`, transformOrigin: "top left" }} />
    </div>
  );
}

function TryLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="inline-flex shrink-0 items-center gap-1 rounded-full bg-ink px-3.5 py-2 text-xs font-bold text-paper">{children} ↗</Link>;
}

// ---- Find a time (Tuesday, sample schedules) ----
const TUESDAY = 2;
const MY_TUESDAY: Span[] = MY_BLOCKS.filter((b) => b.weekday === TUESDAY).map((b) => ({ start: b.start, end: b.end }));
const SHOWN: FriendId[] = ["minji", "jaehyun", "soyeon"];
const pct = (m: number) => ((m - DAY_FROM) / (DAY_TO - DAY_FROM)) * 100;

function FindChapter() {
  const { t: ui, language } = useLanguage();
  const [withIds, setWithIds] = useState<FriendId[]>(["minji"]);
  const [minutes, setMinutes] = useState(60);
  const [pickAt, setPickAt] = useState<number | null>(null);
  const busy = [...MY_TUESDAY, ...withIds.flatMap((id) => friendBusy(id, TUESDAY))];
  const free = freeWindows(busy, 15);
  const fits = freeWindows(busy, minutes);
  const start = pickAt != null && fits.some((s) => pickAt >= s.start && pickAt + minutes <= s.end) ? pickAt : fits[0]?.start ?? null;
  const pick = start != null ? { start, end: start + minutes } : null;
  const names = withIds.map((id) => FRIENDS.find((f) => f.id === id)!.name);

  function drag(event: PointerEvent<HTMLDivElement>) {
    if (event.type === "pointermove" && event.buttons !== 1) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const minute = DAY_FROM + ((event.clientX - rect.left) / rect.width) * (DAY_TO - DAY_FROM);
    const slot = fits.find((s) => minute >= s.start && minute <= s.end);
    if (slot) setPickAt(Math.min(Math.max(Math.round((minute - minutes / 2) / 15) * 15, slot.start), slot.end - minutes));
  }

  const rows: { id: string; name: string; busy: Span[]; on: boolean }[] = [
    { id: "me", name: ui("You"), busy: MY_TUESDAY, on: true },
    ...SHOWN.map((id) => ({ id, name: FRIENDS.find((f) => f.id === id)!.name, busy: friendBusy(id, TUESDAY), on: withIds.includes(id) })),
  ];
  const href = `/try?tab=plans&day=${TUESDAY}&len=${minutes}&with=${withIds.join(",")}${pick ? `&at=${pick.start}` : ""}`;

  return (
    <div className="flex h-full flex-col gap-2.5">
      <div className="rounded-2xl bg-white p-2.5 ring-1 ring-gray-200/70">
        <p className="mb-1.5 text-[11px] text-gray-500">{ui("Tuesday")}{names.length ? ` · ${ui("with {0}", { 0: names.join(", ") })}` : ""}</p>
        <div className="space-y-1.5">
          {[...rows, { id: "all", name: ui("Everyone"), busy: [] as Span[], on: true }].map((row) => (
            <div key={row.id} className={`flex items-center gap-1.5 transition-opacity ${row.on ? "" : "opacity-35"}`}>
              <span className="w-[62px] shrink-0 truncate text-[11px] font-bold">{row.name}</span>
              <div onPointerDown={drag} onPointerMove={drag} className="relative h-6 flex-1 cursor-pointer touch-none overflow-hidden rounded-md bg-gray-100">
                {row.busy.map((b, i) => <span key={i} className="absolute inset-y-0.5 rounded bg-[repeating-linear-gradient(135deg,var(--color-gray-300)_0_2px,transparent_2px_5px)]" style={{ left: `${pct(b.start)}%`, width: `${pct(b.end) - pct(b.start)}%` }} />)}
                {row.id === "all" && free.map((s) => <span key={s.start} className="absolute inset-y-0.5 rounded bg-brand-soft" style={{ left: `${pct(s.start)}%`, width: `${pct(s.end) - pct(s.start)}%` }} />)}
                {pick && <span className={`absolute inset-y-0 rounded ${row.id === "all" ? "bg-brand" : "ring-2 ring-brand"}`} style={{ left: `${pct(pick.start)}%`, width: `${pct(pick.end) - pct(pick.start)}%` }} />}
              </div>
            </div>
          ))}
        </div>
        <div className="ml-[68px] mt-1 flex justify-between text-[9px] text-gray-500"><span>8am</span><span>12pm</span><span>4pm</span><span>8pm</span></div>
      </div>
      <p className="px-1 text-[11px] font-bold text-brand">{ui("Everyone’s free")}</p>
      <div className="grid grid-cols-2 gap-1.5">
        {fits.slice(0, 4).map((s) => {
          const on = pick && pick.start >= s.start && pick.end <= s.end;
          return (
            <button key={s.start} type="button" onClick={() => setPickAt(s.start)} className={`rounded-xl px-2 py-1.5 text-left text-[11px] font-bold ${on ? "bg-brand text-on-brand" : "bg-white ring-1 ring-gray-200"}`}>
              {rangeLabel(s.start, s.end, language)}
            </button>
          );
        })}
        {fits.length === 0 && <p className="col-span-2 text-[11px]">{ui("Nothing works for everyone. Try a shorter plan or fewer people.")}</p>}
      </div>
      {pick && (
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-white p-2.5 ring-1 ring-gray-200/70">
          <span className="min-w-0 text-[11px] leading-tight">
            <span className="block text-gray-500">{ui("New plan")}</span>
            <b className="block text-[12px]">{ui("Tuesday")}, {rangeLabel(pick.start, pick.end, language)}</b>
            <span className="block truncate text-gray-500">{names.length ? ui("Inviting {0}", { 0: names.join(", ") }) : ui("Just you")}</span>
          </span>
          <TryLink href={href}>{ui("Try it")}</TryLink>
        </div>
      )}
      <div className="mt-auto space-y-1.5 rounded-2xl bg-white p-2 ring-1 ring-gray-200/70">
        <div className="flex items-center gap-1">
          {SHOWN.map((id) => {
            const on = withIds.includes(id);
            return (
              <button key={id} type="button" aria-pressed={on} onClick={() => { setWithIds(on ? withIds.filter((x) => x !== id) : [...withIds, id]); setPickAt(null); }}
                className={`rounded-full px-2 py-1 text-[11px] font-bold ${on ? "bg-ink text-paper" : "bg-gray-100 text-gray-600"}`}>{FRIENDS.find((f) => f.id === id)!.name}</button>
            );
          })}
          <span className="ml-auto inline-flex shrink-0 rounded-full bg-gray-100 p-0.5">
            {[30, 60, 120].map((d) => (
              <button key={d} type="button" aria-pressed={minutes === d} onClick={() => { setMinutes(d); setPickAt(null); }}
                className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold ${minutes === d ? "bg-white text-ink shadow-sm" : "text-gray-500"}`}>{d < 60 ? ui("{0}m", { 0: d }) : ui("{0}h", { 0: d / 60 })}</button>
            ))}
          </span>
        </div>
      </div>
    </div>
  );
}

// ---- Replies ----
function ReplyChapter() {
  const { t: ui } = useLanguage();
  const [isPrivate, setIsPrivate] = useState(false);
  const [sent, setSent] = useState<{ private: boolean } | null>(null);
  return (
    <div className="flex h-full flex-col gap-2.5">
      <div className="rounded-2xl bg-white p-3 ring-1 ring-gray-200/70">
        <p className="text-[11px]"><b>Dohyun</b> <span className="text-gray-500">· 12m</span></p>
        <span className="tag mt-1 text-[10px]">CAS · Economics · EC 101</span>
        <p className="mt-1.5 text-[13px] font-bold">EC 101 midterm study group</p>
        <p className="text-[11px] text-gray-600">Thursday 7pm at Mugar, 2nd floor.</p>
        <div className="mt-2.5 flex gap-2">
          <Avatar name="Minji" size="sm" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="rounded-xl bg-gray-50 px-2.5 py-1.5 text-[11px]"><b>Minji</b><p>Can we start at 7:15? My lab runs late.</p></div>
            {sent && (
              <div className={`rounded-xl px-2.5 py-1.5 text-[11px] ${sent.private ? "border border-dashed border-gray-300 bg-gray-50" : "bg-gray-50"}`}>
                <b>{ui("You")}</b> → Minji
                {sent.private && <span className="ml-1.5 inline-flex items-center gap-0.5 rounded-full bg-gray-200 px-1 text-[9px] font-bold"><Icon name="lock" className="h-2.5 w-2.5" />{ui("Private")}</span>}
                <p>7:15 works for me too!</p>
              </div>
            )}
          </div>
        </div>
      </div>
      <p className="rounded-xl bg-white px-3 py-2 text-[11px] ring-1 ring-gray-200/70">
        <b>{ui("Who sees your reply:")}</b>{" "}
        {isPrivate ? ui("Only you and {0}.", { 0: "Minji" }) : ui("Everyone who opens the post.")}
      </p>
      <div className="mt-auto space-y-2 rounded-2xl bg-white p-2.5 ring-1 ring-gray-200/70">
        <p className="rounded-lg bg-gray-50 px-2.5 py-1.5 text-[11px] text-gray-600">{ui("Replying to {0}", { 0: "Minji" })}: 7:15 works for me too!</p>
        <div className="flex items-center gap-1.5">
          <span className="inline-flex rounded-full bg-gray-100 p-0.5">
            {([[false, "Public", "globe"], [true, "Private", "lock"]] as const).map(([value, label, icon]) => (
              <button key={label} type="button" aria-pressed={isPrivate === value} onClick={() => { setIsPrivate(value); setSent(null); }}
                className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-bold ${isPrivate === value ? "bg-white text-ink shadow-sm" : "text-gray-500"}`}><Icon name={icon} className="h-3 w-3" />{ui(label)}</button>
            ))}
          </span>
          {sent ? <span className="ml-auto"><TryLink href="/try?tab=academics">{ui("Try it")}</TryLink></span> : (
            <button type="button" onClick={() => setSent({ private: isPrivate })} className="ml-auto rounded-full bg-brand px-3 py-1.5 text-[11px] font-bold text-on-brand">{ui("Reply")}</button>
          )}
        </div>
      </div>
    </div>
  );
}

// ---- Report ----
function ReportChapter() {
  const { t: ui } = useLanguage();
  const [step, setStep] = useState<"idle" | "reasons" | "hidden">("idle");
  const [reason, setReason] = useState("");
  return (
    <div className="flex h-full flex-col gap-2.5">
      <div className="rounded-2xl bg-white p-3 ring-1 ring-gray-200/70">
        <p className="text-[11px]"><b>Dohyun</b> <span className="text-gray-500">· 12m</span></p>
        <p className="mt-1 text-[13px] font-bold">EC 101 midterm study group</p>
      </div>
      {step === "hidden" ? (
        <div className="rounded-2xl bg-white p-3 text-[11px] text-gray-700 ring-1 ring-gray-200/70">
          {ui("Thanks for reporting. We've hidden that post for you, and the team will review it.")}
        </div>
      ) : (
        <div className="rounded-2xl bg-white p-3 ring-1 ring-gray-200/70">
          <div className="flex items-center justify-between">
            <p className="text-[11px]"><b>Promo Deals</b> <span className="text-gray-500">· 30m</span></p>
            {step === "idle" && <button type="button" onClick={() => setStep("reasons")} className="rounded-full bg-gray-100 px-2.5 py-1 text-[11px] font-bold text-gray-700">{ui("Report")}</button>}
          </div>
          <p className="mt-1 text-[13px] font-bold">Selling my EC 101 textbook — $40</p>
          <p className="text-[11px] text-gray-600">Barely used, no highlighting. DM me!</p>
          {step === "reasons" && (
            <div className="mt-2 space-y-1.5 rounded-xl bg-gray-50 p-2">
              <p className="text-[11px] font-bold">{ui("Why are you reporting this post?")}</p>
              <div className="flex flex-wrap gap-1">
                {REASONS.slice(0, 4).map((r) => (
                  <button key={r.value} type="button" aria-pressed={reason === r.value} onClick={() => setReason(r.value)}
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${reason === r.value ? "bg-ink text-paper" : "bg-white ring-1 ring-gray-200"}`}>{ui(r.label)}</button>
                ))}
              </div>
              <button type="button" disabled={!reason} onClick={() => setStep("hidden")} className="rounded-full bg-brand px-3 py-1 text-[11px] font-bold text-on-brand disabled:opacity-40">{ui("Send report")}</button>
            </div>
          )}
        </div>
      )}
      <div className="mt-auto rounded-2xl bg-white p-2.5 ring-1 ring-gray-200/70">
        <p className="text-[11px] font-bold">{ui("My reports")}</p>
        {step === "hidden" ? (
          <div className="mt-1 flex items-center justify-between gap-2 text-[11px]">
            <span className="min-w-0 truncate">Selling my EC 101 textbook</span>
            <button type="button" onClick={() => { setStep("idle"); setReason(""); }} className="shrink-0 font-bold text-brand">{ui("Withdraw report")}</button>
          </div>
        ) : <p className="mt-1 text-[11px] text-gray-500">{ui("You haven’t reported any posts.")}</p>}
        <div className="mt-2 flex justify-end"><TryLink href="/try?tab=academics">{ui("Try it")}</TryLink></div>
      </div>
    </div>
  );
}

// ---- Games ----
function GamesChapter() {
  const { t: ui } = useLanguage();
  const [soccer, setSoccer] = useState(false);
  const [hoops, setHoops] = useState(false);
  const games = [
    { title: "Pickup soccer", where: "Sun 2:00 PM · Nickerson", cap: 10, going: 6 + (soccer ? 1 : 0), waiting: 0, me: soccer, toggle: () => setSoccer(!soccer), full: false },
    { title: "3v3 basketball", where: "Thu 9:00 PM · FitRec", cap: 6, going: 6, waiting: 1 + (hoops ? 1 : 0), me: hoops, toggle: () => setHoops(!hoops), full: true },
  ];
  return (
    <div className="flex h-full flex-col gap-2.5">
      {games.map((g) => (
        <div key={g.title} className="rounded-2xl bg-white p-3 ring-1 ring-gray-200/70">
          <p className="text-[13px] font-bold">{g.title}</p>
          <p className="text-[11px] text-gray-500">{g.where}</p>
          <span className="mt-2 flex gap-0.5" aria-hidden>
            {Array.from({ length: g.cap }, (_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i < g.going ? (g.me && !g.full && i === g.going - 1 ? "bg-ink" : "bg-brand") : "bg-gray-200"}`} />)}
          </span>
          <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold">{ui("{0} of {1} going", { 0: g.going, 1: g.cap })}{g.waiting > 0 && <span className="font-normal text-gray-500"> · {ui("{0} on the waitlist", { 0: g.waiting })}</span>}</span>
            <button type="button" onClick={g.toggle} className={`shrink-0 rounded-full px-2.5 py-1 font-bold ${g.me ? "bg-gray-100 text-ink" : "bg-brand text-on-brand"}`}>
              {g.me ? (g.full ? ui("Waitlist #{0}", { 0: 2 }) : ui("You’re going")) : g.full ? ui("Join the waitlist") : ui("I’m going")}
            </button>
          </div>
        </div>
      ))}
      <div className="mt-auto flex items-center justify-between gap-2 rounded-2xl bg-white p-2.5 text-[11px] ring-1 ring-gray-200/70">
        <span className="text-gray-600">{ui("Games you join count down on your Home page.")}</span>
        <TryLink href="/try?tab=sports">{ui("Try it")}</TryLink>
      </div>
    </div>
  );
}
