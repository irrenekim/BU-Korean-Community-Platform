"use client";

import Link from "next/link";
import { SignUpButton } from "@clerk/nextjs";
import { useLanguage } from "@/components/LanguageProvider";
import { LanguageToggle } from "@/components/LanguagePicker";
import LogoMark from "@/components/LogoMark";
import Icon, { type IconName } from "@/components/icons";
import { FRIENDS } from "@/lib/tryDemo";
import TryFeed from "./TryFeed";
import TryPlans from "./TryPlans";
import { TryHome, TrySettings } from "./TryHomeSettings";
import { TABS, TryProvider, useTry, type FindState, type TabId } from "./TryState";

// /try: the whole site with sample people and posts. No login, nothing is saved.
export default function TryApp() {
  const params = new URLSearchParams(window.location.search);
  const tab = (TABS as string[]).includes(params.get("tab") ?? "") ? (params.get("tab") as TabId) : "home";
  const known = new Set<string>(FRIENDS.map((f) => f.id));
  const withIds = (params.get("with") ?? "minji").split(",").filter((id) => known.has(id));
  const minutes = [30, 60, 120].includes(Number(params.get("len"))) ? Number(params.get("len")) : 60;
  const weekday = Math.min(5, Math.max(1, Number(params.get("day")) || 2));
  const at = Number(params.get("at"));
  const find: FindState = { with: withIds, minutes, weekday, pick: Number.isFinite(at) && at > 0 ? at : null };
  return (
    <TryProvider initial={{ tab, find }}>
      <Shell />
    </TryProvider>
  );
}

function Shell() {
  const { t: ui } = useLanguage();
  const demo = useTry();
  const tabs: [TabId, string, IconName][] = [
    ["home", "Home", "home"], ["academics", "Academics", "academics"], ["sports", "Sports", "sports"],
    ["housing", "Housing", "housing"], ["plans", "Plans", "calendar"], ["settings", "My settings", "settings"],
  ];
  return (
    <div className="mx-auto max-w-[1120px] px-4 pb-10 lg:px-8">
      <header className="flex items-center justify-between gap-3 py-5">
        <Link href="/" className="flex items-center gap-2.5">
          <LogoMark className="h-10 w-10 shrink-0" />
          <span className="hidden leading-tight sm:block">
            <span className="block text-[17px] font-extrabold tracking-tight">{ui("Korean Community")}</span>
            <span className="block text-xs font-medium text-gray-500">{ui("Practice mode")}</span>
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <LanguageToggle />
          <SignUpButton mode="modal"><button className="btn-primary home-auth-button px-4 py-2 text-sm">{ui("Join with @bu.edu")}</button></SignUpButton>
        </div>
      </header>

      <p className="card mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 px-4 py-3 text-sm text-gray-600">
        <span className="h-2 w-2 rounded-full bg-brand" /><b className="text-ink">{ui("Practice mode.")}</b>{ui("Sample people and posts. Try anything: post, comment, report, join a game, find a time. Nothing is saved or sent.")}
      </p>

      <nav aria-label={ui("Main")} className="sticky top-0 z-30 -mx-4 mb-6 overflow-x-auto bg-paper/90 px-4 py-2 backdrop-blur lg:mx-0 lg:px-0">
        <div className="flex gap-1.5">
          {tabs.map(([id, label, icon]) => (
            <button key={id} type="button" aria-current={demo.tab === id ? "page" : undefined} onClick={() => demo.setTab(id)}
              className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm transition ${demo.tab === id ? "nav-active font-bold text-ink" : "font-medium text-gray-600 hover:bg-white/70 hover:text-ink"}`}>
              <Icon name={icon} className={`h-[18px] w-[18px] ${demo.tab === id ? "text-brand" : ""}`} />{ui(label)}
            </button>
          ))}
        </div>
      </nav>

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
  );
}
