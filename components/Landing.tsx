"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { SignInButton, SignUpButton } from "@clerk/nextjs";
import { useLanguage } from "@/components/LanguageProvider";
import { LanguageToggle } from "@/components/LanguagePicker";
import ThemePicker from "@/components/ThemePicker";
import LogoMark from "@/components/LogoMark";
import Icon, { type IconName } from "@/components/icons";
import { DAY_END, DAY_START, freeSlots, mergeBusy, rangeLabel } from "@/lib/schedule";

// The front page for visitors who aren't logged in. Plain cards, no gradients.
// Everything shown here is something the site really does; the people and posts are samples.

const glass = "rounded-3xl bg-white ring-1 ring-gray-200/70";
const accentText = "text-brand";

export default function Landing() {
  const { t: ui } = useLanguage();
  return (
    <div>
      <div className="mx-auto max-w-[1120px] px-4 lg:px-8">
        <TopBar />
        <Hero />

        <Band id="board" title={ui("On the board this week")} note={ui("Real posts look like this. Log in to open them.")}>
          <Board />
        </Band>

        <Band id="try" title={ui("Find a time without the group-chat poll")} note={ui("Pick how long. The hours when all four of you are free light up.")}>
          <TryFindTime />
        </Band>

        <Band id="style" title={ui("Pick a style")} note={ui("Same site, your colors. Pick light or dark and a color. It’s saved in this browser and follows you to every page.")}>
          <div className={`${glass} p-6`}><ThemePicker bare /></div>
        </Band>

        <Band id="features" title={ui("Also in there")}>
          <Features />
        </Band>

        <section className={`${glass} my-14 flex flex-wrap items-center justify-between gap-6 p-7 sm:p-10`}>
          <div>
            <h2 className="text-[clamp(28px,3.2vw,40px)] font-extrabold leading-tight tracking-[-0.035em]">{ui("All you need is your BU email")}</h2>
            <p className="mt-1.5 text-gray-600">{ui("Works in your browser on your phone or laptop.")}</p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <SignUpButton mode="modal"><button className="btn-primary home-auth-button px-6 py-3 text-base">{ui("Join with @bu.edu")}</button></SignUpButton>
            <SignInButton mode="modal"><button className="btn-secondary home-auth-button px-6 py-3 text-base">{ui("Log in")}</button></SignInButton>
          </div>
        </section>

        <p className="pb-2 text-sm text-gray-500">{ui("Korean Community @ BU · Made by BU LIKELION")}</p>
      </div>
    </div>
  );
}

function TopBar() {
  const { t: ui } = useLanguage();
  const links = [["#try", "Try it"], ["#features", "Features"], ["#style", "Style"]] as const;
  return (
    <header className="flex items-center justify-between gap-3 py-5">
      <div className="flex min-w-0 items-center gap-6 lg:gap-9">
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <LogoMark className="h-10 w-10 shrink-0" />
          <span className="hidden leading-tight sm:block">
            <span className="block text-[17px] font-extrabold tracking-tight">{ui("Korean Community")}</span>
            <span className="block text-xs font-medium text-gray-500">{ui("Boston University")}</span>
          </span>
        </Link>
        <nav aria-label={ui("On this page")} className="hidden items-center gap-6 text-[15px] font-medium text-gray-600 md:flex">
          {links.map(([href, label]) => (
            <a key={href} href={href} className="hover:text-ink">{ui(label)}</a>
          ))}
        </nav>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <LanguageToggle />
        <SignInButton mode="modal"><button className="hidden rounded-full px-3 py-2 text-sm font-semibold text-gray-700 hover:text-ink sm:block">{ui("Log in")}</button></SignInButton>
        <SignUpButton mode="modal"><button className="btn-primary home-auth-button px-4 py-2 text-sm">{ui("Get started")}</button></SignUpButton>
      </div>
    </header>
  );
}

function Hero() {
  const { t: ui } = useLanguage();
  return (
    <section className="grid items-center gap-10 pb-14 pt-6 md:grid-cols-[1.1fr_1fr] md:pt-12">
      <div>
        <p className="mb-6 inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold text-gray-600 ring-1 ring-gray-200">
          <span className="h-2 w-2 rounded-full bg-brand" />{ui("Korean Community @ Boston University")}
        </p>
        <h1 className="text-[clamp(42px,5.4vw,68px)] font-extrabold leading-[1.02] tracking-[-0.035em]">
          {ui("Where BU Korean students")} <span className={accentText}>{ui("connect")}</span>
        </h1>
        <p className="mt-5 max-w-[31em] text-lg leading-relaxed text-gray-600">
          {ui("Study groups, pickup games and sublets from Korean students at Boston University, in one feed instead of twenty group chats.")}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <SignUpButton mode="modal"><button className="btn-primary home-auth-button px-6 py-3 text-base">{ui("Join with @bu.edu")} →</button></SignUpButton>
          <SignInButton mode="modal"><button className="btn-secondary home-auth-button px-6 py-3 text-base">{ui("Log in")}</button></SignInButton>
        </div>
        <p className="mt-4 text-sm text-gray-500">{ui("Only verified BU emails can join.")}</p>
      </div>
      <PhonePreview />
    </section>
  );
}

// A picture of the Home screen on a phone (sample data), with two floating cards.
function PhonePreview() {
  const { t: ui } = useLanguage();
  const week = [
    { time: "9:30", ampm: "AM", title: "EC 101 lecture", where: "9:30–10:45 AM · CAS 522" },
    { time: "12:30", ampm: "PM", title: "CS 111 lab", where: "12:30–2:15 PM · CDS" },
    { time: "7:00", ampm: "PM", title: "EC 101 midterm study group", where: "7:00–9:00 PM · Mugar", next: true },
  ];
  const tabs: [IconName, string][] = [["home", "Home"], ["academics", "Academics"], ["sports", "Sports"], ["housing", "Housing"], ["calendar", "Plans"], ["settings", "Me"]];
  return (
    <div aria-label={ui("Preview of the Home screen")} role="img" className="flex justify-center md:justify-end">
      <div className="relative w-[316px] max-w-full">
      <div className="rounded-[54px] bg-white p-3 ring-1 ring-gray-200 shadow-[0_20px_50px_rgba(0,0,0,0.08)]">
        <div className="relative rounded-[44px] bg-paper px-3.5 pb-24 pt-5">
          <div className="relative mb-3 text-center text-[15px] font-bold">{ui("Home")}
            <span className="absolute right-0 top-[-3px] grid h-7 w-7 place-items-center rounded-full bg-brand-soft text-[11px] font-extrabold text-brand-dark">IK</span>
          </div>
          <p className="text-xs text-gray-500">{ui("Wednesday, Dec 2")}</p>
          <p className="mb-3 text-[21px] font-extrabold tracking-tight">{ui("Good afternoon, Irene")}</p>
          <div className="mb-3 rounded-3xl bg-ink p-4 text-paper">
            <p className="text-xs font-semibold opacity-70">{ui("Up next")}</p>
            <p className="mt-1 text-3xl font-extrabold tracking-tight">D-3</p>
            <p className="mt-1 font-bold">{ui("Pickup soccer")}</p>
            <p className="text-xs opacity-70">{ui("Sun 2:00 PM · Nickerson Field")}</p>
          </div>
          <div className="rounded-3xl bg-white p-3 ring-1 ring-gray-200/70">
            <p className="mb-1.5 px-1 text-xs font-bold text-gray-500">{ui("My week · Today")}</p>
            <ul className="space-y-1.5">
              {week.map((entry) => (
                <li key={entry.title} className="grid grid-cols-[40px_1fr] items-center gap-2">
                  <span className="text-right text-xs font-bold leading-tight">{entry.time}<span className="block text-[10px] font-semibold text-gray-500">{entry.ampm}</span></span>
                  <span className={`rounded-xl px-2 py-1.5 ${entry.next ? "ring-2 ring-brand" : ""}`}>
                    <span className="block text-[13px] font-bold leading-tight">{ui(entry.title)}</span>
                    <span className="block text-[11px] text-gray-500">{entry.where}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="absolute inset-x-3 bottom-4 grid grid-cols-6 rounded-3xl bg-white p-1.5 ring-1 ring-gray-200">
            {tabs.map(([icon, label], i) => (
              <span key={label} className={`flex flex-col items-center gap-0.5 rounded-xl py-1 ${i === 0 ? "bg-brand-soft text-brand" : "text-gray-500"}`}>
                <Icon name={icon} className="h-4 w-4" /><span className="text-[9px] font-bold">{ui(label)}</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="absolute -left-44 top-40 hidden w-52 rounded-[20px] bg-white p-3.5 ring-1 ring-gray-200 shadow-[0_12px_30px_rgba(0,0,0,0.08)] xl:block">
        <p className="flex items-center gap-2 text-sm font-bold"><Icon name="sports" className="h-4 w-4 text-brand" />{ui("Pickup soccer")}</p>
        <p className="mt-0.5 text-xs text-gray-500">{ui("Sun 2:00 PM · Nickerson")}</p>
        <Spots taken={6} total={10} />
        <p className="mt-1 text-xs font-bold">{ui("{0} of {1} going", { 0: 6, 1: 10 })}</p>
      </div>
      <div className="absolute -left-48 bottom-24 hidden w-56 rounded-[20px] bg-white p-3.5 ring-1 ring-gray-200 shadow-[0_12px_30px_rgba(0,0,0,0.08)] xl:block">
        <p className="text-xs text-gray-500">{ui("Everyone’s free")}</p>
        <p className="text-xl font-extrabold tracking-tight text-brand">12:00–1:00 PM</p>
        <p className="mt-1.5 flex items-center gap-2 text-xs font-bold">
          <span className="flex -space-x-1.5">
            {["IK", "MJ", "JH", "SY"].map((initials) => (
              <span key={initials} className="grid h-6 w-6 place-items-center rounded-full bg-brand-soft text-[9px] font-extrabold text-brand-dark ring-2 ring-white">{initials}</span>
            ))}
          </span>
          {ui("All 4 can make it")}
        </p>
      </div>
      </div>
    </div>
  );
}

function Spots({ taken, total }: { taken: number; total: number }) {
  return (
    <span className="mt-2 flex gap-1" aria-hidden>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`h-1.5 flex-1 rounded-full ${i < taken ? "bg-brand" : "bg-gray-200"}`} />
      ))}
    </span>
  );
}

function Band({ id, title, note, children }: { id: string; title: string; note?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6 py-12">
      <div className="mb-6 grid items-end gap-3 md:grid-cols-2 md:gap-10">
        <h2 className="text-[clamp(28px,3.2vw,40px)] font-extrabold leading-tight tracking-[-0.035em]">{title}</h2>
        {note && <p className="max-w-[34em] text-gray-600">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function Board() {
  const { t: ui } = useLanguage();
  const card = `${glass} flex flex-col gap-2.5 p-6 transition hover:ring-gray-300`;
  return (
    <div className="grid gap-5 md:grid-cols-3">
      <Link href="/academics" className={card}>
        <span className="tag self-start">CAS · Economics · EC 101</span>
        <h3 className="text-[19px] font-extrabold leading-snug tracking-tight">{ui("EC 101 midterm study group")}</h3>
        <p className="text-sm text-gray-600">{ui("Today · 7:00 PM · Mugar Library, 2nd floor")}</p>
        <p className="flex items-center gap-1.5 text-sm text-gray-500"><Icon name="comment" className="h-4 w-4" />{ui("{0} comments", { 0: 3 })}</p>
        <span className="mt-auto pt-2 font-bold text-brand">{ui("Open Academics")} →</span>
      </Link>
      <Link href="/sports" className={card}>
        <span className="tag self-start">{ui("Soccer")}</span>
        <h3 className={`text-[32px] font-extrabold leading-none tracking-tight ${accentText}`}>{ui("Pickup soccer")}</h3>
        <p className="text-sm text-gray-600">{ui("Sun · 2:00 PM · Nickerson Field · all levels")}</p>
        <Spots taken={6} total={10} />
        <p className="text-sm font-semibold">{ui("6 of 10 going · then a waitlist")}</p>
        <span className="mt-auto pt-2 font-bold text-brand">{ui("Open Sports")} →</span>
      </Link>
      <Link href="/housing" className={card}>
        <span className="tag self-start">Allston</span>
        <h3 className="text-[19px] font-extrabold leading-snug tracking-tight">{ui("Spring sublet, 1 room in a 3BR")}</h3>
        <div className="grid grid-cols-3 gap-1.5" aria-hidden>
          {[0, 1, 2].map((i) => (
            <span key={i} className="grid aspect-[4/3] place-items-center rounded-xl bg-gray-100 text-gray-400"><Icon name="housing" className="h-5 w-5" /></span>
          ))}
        </div>
        <p className="text-sm text-gray-600">{ui("January to May · 5 minutes to West Campus")}</p>
        <span className="mt-auto pt-2 font-bold text-brand">{ui("Open Housing")} →</span>
      </Link>
    </div>
  );
}

// A working mini "Find a time" with four sample schedules.
const PEOPLE: { initials: string; name: string; busy: [number, number][] }[] = [
  { initials: "IK", name: "You", busy: [[570, 645], [840, 915], [1080, 1170]] },
  { initials: "MJ", name: "Minji", busy: [[480, 600], [900, 960], [1020, 1110]] },
  { initials: "JH", name: "Jaehyun", busy: [[600, 720], [870, 930], [1140, 1200]] },
  { initials: "SY", name: "Soyeon", busy: [[660, 720], [810, 840], [990, 1080]] },
];
const HOURS = Array.from({ length: (DAY_END - DAY_START) / 60 + 1 }, (_, i) => DAY_START / 60 + i);
const pct = (min: number) => ((min - DAY_START) / (DAY_END - DAY_START)) * 100;

function TryFindTime() {
  const { t: ui, language } = useLanguage();
  const [minutes, setMinutes] = useState(60);
  const busy = useMemo(() => mergeBusy(PEOPLE.flatMap((p) => p.busy.map(([start, end]) => ({ start, end })))), []);
  const free = freeSlots(busy, 15);
  const fits = freeSlots(busy, minutes);
  const pick = fits[0] ? { start: fits[0].start, end: fits[0].start + minutes } : null;
  const hourLabel = (h: number) => language === "ko" ? `${h}시` : `${h % 12 === 0 ? 12 : h % 12}${h < 12 ? "am" : "pm"}`;

  return (
    <div className="grid items-center gap-7 lg:grid-cols-[1.5fr_1fr]">
      <div className={`${glass} min-w-0 p-5`}>
        <p className="mb-2 text-sm font-bold">{ui("How long")}</p>
        <div className="mb-4 inline-flex rounded-full bg-gray-100 p-1">
          {[30, 60, 120].map((d) => (
            <button key={d} type="button" aria-pressed={minutes === d} onClick={() => setMinutes(d)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${minutes === d ? "bg-white text-ink shadow-sm" : "text-gray-500 hover:text-ink"}`}>
              {d < 60 ? ui("{0}m", { 0: d }) : ui("{0}h", { 0: d / 60 })}
            </button>
          ))}
        </div>
        <div className="overflow-x-auto">
          <div className="min-w-[560px] space-y-2">
            <div className="flex gap-2">
              <span className="w-24 shrink-0" />
              <div className="relative h-4 flex-1 text-[11px] text-gray-500">
                {HOURS.filter((h) => h % 2 === 0).map((h) => (
                  <span key={h} className="absolute whitespace-nowrap" style={{ left: `${pct(h * 60)}%`, transform: h === HOURS[0] ? "none" : "translateX(-50%)" }}>{hourLabel(h)}</span>
                ))}
              </div>
            </div>
            {PEOPLE.map((p) => (
              <Row key={p.initials} label={<><Initials text={p.initials} />{ui(p.name)}</>}>
                {p.busy.map(([s, e]) => <Bar key={s} start={s} end={e} className="bg-[repeating-linear-gradient(135deg,var(--color-gray-300)_0_2px,transparent_2px_6px)]" />)}
              </Row>
            ))}
            <Row label={<span className="font-bold">{ui("Everyone")}</span>}>
              {free.map((s) => <Bar key={s.start} start={s.start} end={s.end} className="bg-brand-soft" />)}
              {pick && <Bar start={pick.start} end={pick.end} className="bg-brand ring-2 ring-white" />}
            </Row>
            <div className="ml-[104px] flex gap-4 pt-1 text-xs text-gray-500">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-4 rounded bg-[repeating-linear-gradient(135deg,var(--color-gray-300)_0_2px,transparent_2px_6px)]" />{ui("Busy")}</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-4 rounded bg-brand-soft" />{ui("Everyone’s free")}</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-4 rounded bg-brand" />{ui("Your pick")}</span>
            </div>
          </div>
        </div>
      </div>
      <div aria-live="polite">
        {pick ? (
          <>
            <p className="text-sm text-gray-500">{ui("Everyone’s free")}</p>
            <p className="mb-4 text-[clamp(28px,3vw,38px)] font-extrabold tracking-tight">{rangeLabel(pick.start, pick.end, language)}</p>
          </>
        ) : (
          <p className="mb-4 font-semibold">{ui("Nothing works for all four. Try a shorter plan.")}</p>
        )}
        <SignUpButton mode="modal"><button className="btn-primary home-auth-button px-5 py-2.5">{ui("Make it a plan")} →</button></SignUpButton>
        <p className="mt-3 text-sm text-gray-500">{ui("In the app, it uses your real classes and your friends’ schedules. Friends only see “Busy”.")}</p>
      </div>
    </div>
  );
}

function Initials({ text }: { text: string }) {
  return <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-soft text-[10px] font-extrabold text-brand-dark">{text}</span>;
}

function Row({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="flex w-24 shrink-0 items-center gap-1.5 truncate text-sm font-semibold">{label}</span>
      <div className="relative h-7 flex-1 overflow-hidden rounded-lg bg-gray-50 ring-1 ring-gray-200">
        {HOURS.slice(1, -1).map((h) => <span key={h} aria-hidden className="absolute inset-y-0 w-px bg-gray-200" style={{ left: `${pct(h * 60)}%` }} />)}
        {children}
      </div>
    </div>
  );
}

function Bar({ start, end, className }: { start: number; end: number; className: string }) {
  return <span className={`absolute inset-y-1 rounded-md ${className}`} style={{ left: `${pct(start)}%`, width: `${pct(end) - pct(start)}%` }} />;
}

function Features() {
  const { t: ui } = useLanguage();
  const items: [string, string][] = [
    ["D-day countdowns", "Games you’re going to count down on your Home page."],
    ["Follow a course or major", "Follow EC 101 or a whole major and get an email when someone posts."],
    ["Games close when full", "Each game has a player limit. Once it’s full, new people join the waitlist."],
    ["Friends by @username", "Add friends by @username or send your invite link."],
    ["Busy, not details", "Friends see “Busy” unless you choose to show a class name."],
    ["Public or private replies", "Reply to anyone, or keep it between you and them."],
    ["Report and withdraw", "Report a post to hide it. Changed your mind? Withdraw it in My settings."],
    ["한국어 or English", "Switch anytime. Your choice is remembered on this device."],
  ];
  return (
    <ul className="grid gap-x-9 md:grid-cols-2">
      {items.map(([title, text]) => (
        <li key={title} className="grid grid-cols-[28px_1fr] gap-3 border-t border-gray-200 py-4">
          <span className="mt-0.5 grid h-6 w-6 place-items-center rounded-full bg-brand text-on-brand">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10" /></svg>
          </span>
          <span>
            <b className="block text-[17px]">{ui(title)}</b>
            <span className="mt-0.5 block text-[15px] text-gray-600">{ui(text)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
