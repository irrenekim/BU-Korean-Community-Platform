"use client";

import { useEffect, useRef } from "react";
import { SignUpButton } from "@clerk/nextjs";
import Link from "next/link";
import { useLanguage } from "@/components/LanguageProvider";
import { LanguageToggle } from "@/components/LanguagePicker";
import LogoMark from "@/components/LogoMark";
import Icon, { type IconName } from "@/components/icons";
import { FRIENDS } from "@/lib/tryDemo";
import TryFeed from "./TryFeed";
import TryPlans from "./TryPlans";
import { TryHome, TrySettings } from "./TryHomeSettings";
import { TABS, TryProvider, useTry, type FindState, type TabId } from "./TryState";

// The whole site with sample people and posts. No login, nothing is saved.
// Same layout as the real site: a menu on the left on big screens, tabs at the bottom on phones.
// `embedded` = shown inside the laptop picture on the front page (scrolls inside its own box).
export default function TryApp({ embedded = false }: { embedded?: boolean }) {
  const params = new URLSearchParams(embedded ? "" : window.location.search);
  const tab = (TABS as string[]).includes(params.get("tab") ?? "") ? (params.get("tab") as TabId) : "home";
  const known = new Set<string>(FRIENDS.map((f) => f.id));
  const withIds = (params.get("with") ?? "minji").split(",").filter((id) => known.has(id));
  const minutes = [30, 60, 120].includes(Number(params.get("len"))) ? Number(params.get("len")) : 60;
  const weekday = Math.min(5, Math.max(1, Number(params.get("day")) || 2));
  const at = Number(params.get("at"));
  const find: FindState = { with: withIds, minutes, weekday, pick: Number.isFinite(at) && at > 0 ? at : null };
  return (
    <TryProvider initial={{ tab, find, embedded }}>
      <Shell embedded={embedded} />
    </TryProvider>
  );
}

const NAV: [TabId, string, string, IconName][] = [
  ["home", "Home", "Home", "home"], ["academics", "Academics", "Academics", "academics"], ["sports", "Sports", "Sports", "sports"],
  ["housing", "Housing", "Housing", "housing"], ["plans", "Plans", "Plans", "calendar"], ["settings", "My settings", "Me", "settings"],
];

function Shell({ embedded }: { embedded: boolean }) {
  const { t: ui } = useLanguage();
  const demo = useTry();
  const scroller = useRef<HTMLDivElement>(null);

  // Inside the laptop picture, go back to the top of the box when the tab changes.
  useEffect(() => { if (embedded) scroller.current?.scrollTo({ top: 0 }); }, [embedded, demo.tab]);

  return (
    <div className={`@container ${embedded ? "h-full" : ""}`}>
      <div className={`flex ${embedded ? "h-full" : "min-h-screen"}`}>
        {/* Left menu (wide screens), same as the real site */}
        <aside className={`hidden w-[236px] shrink-0 flex-col gap-6 border-r border-gray-200 px-5 py-6 @3xl:flex ${embedded ? "h-full overflow-y-auto" : "sticky top-0 h-screen"}`}>
          <Link href="/" className="flex items-center gap-2.5">
            <LogoMark className="h-9 w-9 shrink-0" />
            <span className="leading-tight">
              <span className="block text-[15px] font-extrabold tracking-tight">{ui("Korean Community")}</span>
              <span className="block text-xs font-medium text-gray-500">{ui("Practice mode")}</span>
            </span>
          </Link>
          <nav aria-label={ui("Main")} className="flex flex-col gap-1">
            {NAV.map(([id, label, , icon]) => (
              <button key={id} type="button" aria-current={demo.tab === id ? "page" : undefined} onClick={() => demo.setTab(id)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] transition ${demo.tab === id ? "nav-active font-bold text-ink" : "font-medium text-gray-600 hover:bg-white/70 hover:text-ink"}`}>
                <Icon name={icon} className={`h-[22px] w-[22px] ${demo.tab === id ? "text-brand" : ""}`} />{ui(label)}
              </button>
            ))}
          </nav>
          <div className="mt-auto space-y-3">
            <LanguageToggle />
            <p className="text-sm text-gray-600">{ui("This is practice mode. Join with your @bu.edu email to do it for real.")}</p>
            <SignUpButton mode="modal"><button className="btn-primary home-auth-button w-full">{ui("Join with @bu.edu")}</button></SignUpButton>
            <p className="px-1 text-xs text-gray-400">{ui("Made by BU LIKELION")}</p>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top bar (phones) */}
          <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-gray-200 bg-paper/90 px-4 py-2.5 backdrop-blur @3xl:hidden">
            <Link href="/" className="flex items-center gap-2"><LogoMark className="h-8 w-8" /><span className="text-sm font-extrabold">{ui("Practice mode")}</span></Link>
            <div className="flex items-center gap-2">
              <LanguageToggle />
              <SignUpButton mode="modal"><button className="btn-primary home-auth-button px-3 py-1.5 text-sm">{ui("Join")}</button></SignUpButton>
            </div>
          </header>

          <div ref={scroller} className={`flex-1 px-4 py-6 @3xl:px-8 @3xl:py-8 ${embedded ? "overflow-y-auto" : ""}`}>
            <div className="mx-auto max-w-[960px]">
              <p className="card mb-6 flex flex-wrap items-center gap-x-2 gap-y-1 px-4 py-3 text-sm text-gray-600">
                <span className="h-2 w-2 rounded-full bg-brand" /><b className="text-ink">{ui("Practice mode.")}</b>
                {ui("Sample people and posts. Try anything: post, comment, report, join a game, find a time. Nothing is saved or sent.")}
              </p>
              <main>
                {demo.tab === "home" && <TryHome />}
                {(demo.tab === "academics" || demo.tab === "sports" || demo.tab === "housing") && <TryFeed key={demo.tab} slug={demo.tab} />}
                {demo.tab === "plans" && <TryPlans />}
                {demo.tab === "settings" && <TrySettings />}
              </main>
              <section className="card mt-12 flex flex-wrap items-center justify-between gap-4 p-6">
                <div>
                  <h2 className="text-xl font-extrabold tracking-tight">{ui("Like it? Do it for real.")}</h2>
                  <p className="text-gray-600">{ui("Join with your @bu.edu email to post, plan with your real friends and get alerts.")}</p>
                </div>
                <SignUpButton mode="modal"><button className="btn-primary home-auth-button px-5 py-2.5">{ui("Join with @bu.edu")}</button></SignUpButton>
              </section>
            </div>
          </div>

          {/* Bottom tabs (phones), same as the real site */}
          <nav aria-label={ui("Main")} className="sticky bottom-0 z-30 grid grid-cols-6 border-t border-gray-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur @3xl:hidden">
            {NAV.map(([id, , short, icon]) => (
              <button key={id} type="button" aria-current={demo.tab === id ? "page" : undefined} onClick={() => demo.setTab(id)}
                className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${demo.tab === id ? "font-bold text-brand" : "font-medium text-gray-500"}`}>
                <Icon name={icon} className="h-6 w-6" />{ui(short)}
              </button>
            ))}
          </nav>
        </div>
      </div>
    </div>
  );
}
