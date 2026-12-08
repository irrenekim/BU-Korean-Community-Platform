"use client";

import { useLanguage } from "@/components/LanguageProvider";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { Show, SignInButton, SignUpButton, UserButton, useSession } from "@clerk/nextjs";
import AdminFeedbackLink from "./AdminFeedbackLink";
import LogoMark from "@/components/LogoMark";
import Icon, { type IconName } from "./icons";
import { useUnreadMessages } from "./useUnreadMessages";

// The app frame around every page:
// big screens get a menu on the left; phones get a top bar and tabs at the bottom.

const links: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/academics", label: "Academics", icon: "academics" },
  { href: "/sports", label: "Sports", icon: "sports" },
  { href: "/housing", label: "Housing", icon: "housing" },
  { href: "/plans", label: "Plans", icon: "calendar" },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

function Logo() {
  const { t: ui } = useLanguage();
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <LogoMark className="h-9 w-9 shrink-0" />
      <span className="leading-tight">
        <span className="block text-[15px] font-extrabold tracking-tight text-ink">{ui("Korean Community")}</span>
        <span className="block text-xs font-medium text-gray-500">{ui("Boston University")}</span>
      </span>
    </Link>
  );
}

function MemberShell({ children }: { children: ReactNode }) {
  const { t: ui } = useLanguage();
  const pathname = usePathname();
  // Remember which page they were on, so the form can pre-pick it.
  const feedbackHref = pathname.startsWith("/feedback") ? "/feedback" : `/feedback?from=${encodeURIComponent(pathname)}`;
  const unread = useUnreadMessages();
  const unreadLabel = unread > 99 ? "99+" : String(unread);

  return (
    <div className="mx-auto flex min-h-screen max-w-[1260px]">
      {/* Left menu (laptops and up) */}
      <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col gap-6 border-r border-gray-200 px-5 py-6 lg:flex">
        <Logo />
        <nav aria-label={ui("Main")} className="flex flex-col gap-1">
          {[...links, { href: "/messages", label: "Messages", icon: "message" as const },
            { href: "/settings", label: "My settings", icon: "settings" as const }].map((link) => {
            const active = isActive(pathname, link.href);
            const badge = link.href === "/messages" && unread > 0;
            return (
              <Link key={link.href} href={link.href} aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] transition ${
                  active ? "nav-active font-bold text-ink" : "font-medium text-gray-600 hover:bg-white/70 hover:text-ink"
                }`}>
                <Icon name={link.icon} className={`h-[22px] w-[22px] ${active ? "text-brand" : ""}`} />
                {ui(link.label)}
                {badge && (
                  <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1.5 text-[11px] font-bold text-on-brand">
                    {unreadLabel}<span className="sr-only"> {ui("unread")}</span>
                  </span>
                )}
              </Link>
            );
          })}
          <AdminFeedbackLink />
        </nav>
        <div className="mt-auto space-y-3">
          <Link href={feedbackHref} aria-current={pathname.startsWith("/feedback") ? "page" : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] transition ${
              pathname.startsWith("/feedback") ? "nav-active font-bold text-ink" : "font-medium text-gray-600 hover:bg-white/70 hover:text-ink"
            }`}>
            <Icon name="feedback" className={`h-[22px] w-[22px] ${pathname.startsWith("/feedback") ? "text-brand" : ""}`} />{ui("Send feedback")}</Link>
          <Show when="signed-out">
            <p className="text-sm text-gray-600">{ui("Join with your @bu.edu email to post, comment and RSVP.")}</p>
            <SignUpButton mode="modal"><button className="btn-primary home-auth-button w-full">{ui("Sign up")}</button></SignUpButton>
            <SignInButton mode="modal"><button className="btn-secondary home-auth-button w-full">{ui("Log in")}</button></SignInButton>
          </Show>
          <Show when="signed-in">
            <div className="flex items-center gap-3 rounded-2xl px-2 py-2">
              <UserButton />
              <span className="text-sm text-gray-600">{ui("Your account")}</span>
            </div>
          </Show>
          <p className="px-2 text-xs text-gray-400">{ui("Made by BU LIKELION")}</p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar (phones and tablets) */}
        <header className="sticky top-0 z-40 flex items-center justify-between border-b border-gray-200 bg-paper/90 px-4 py-2.5 backdrop-blur lg:hidden">
          <Logo />
          <div className="flex items-center gap-2">
            <AdminFeedbackLink compact />
            <Link href="/messages" aria-label={unread > 0 ? ui("Messages, {0} unread", { 0: unreadLabel }) : ui("Messages")} title={ui("Messages")}
              aria-current={pathname.startsWith("/messages") ? "page" : undefined}
              className={`relative grid h-9 w-9 place-items-center rounded-full ${pathname.startsWith("/messages") ? "bg-white text-brand ring-1 ring-gray-200" : "text-gray-600 hover:bg-white"}`}>
              <Icon name="message" className="h-[22px] w-[22px]" />
              {unread > 0 && <span className="absolute right-0.5 top-0.5 h-2.5 w-2.5 rounded-full bg-danger ring-2 ring-paper" aria-hidden />}
            </Link>
            <Link href={feedbackHref} aria-label={ui("Send feedback")} title={ui("Send feedback")}
              className={`grid h-9 w-9 place-items-center rounded-full ${pathname.startsWith("/feedback") ? "bg-white text-brand ring-1 ring-gray-200" : "text-gray-600 hover:bg-white"}`}>
              <Icon name="feedback" className="h-[22px] w-[22px]" />
            </Link>
            <Show when="signed-out">
              <SignInButton mode="modal"><button className="btn-primary home-auth-button px-3 py-1.5">{ui("Log in")}</button></SignInButton>
            </Show>
            <Show when="signed-in"><UserButton /></Show>
          </div>
        </header>

        <div className="flex-1 pb-24 lg:pb-10">{children}</div>
      </div>

      {/* Bottom tabs (phones and tablets) */}
      <nav aria-label={ui("Main")} className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-gray-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {[...links, { href: "/settings", label: "Me", icon: "settings" as const }].map((link) => {
          const active = isActive(pathname, link.href);
          return (
            <Link key={link.href} href={link.href} aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${active ? "font-bold text-brand" : "font-medium text-gray-500"}`}>
              <Icon name={link.icon} className="h-6 w-6" />
              {ui(link.label)}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

// Keep the existing member layout intact; visitors use the full screen.
export default function AppShell({ children }: { children: ReactNode }) {
  const { isLoaded, session } = useSession();
  const { t: ui } = useLanguage();
  const pathname = usePathname();
  const feedbackHref = pathname.startsWith("/feedback") ? "/feedback" : `/feedback?from=${encodeURIComponent(pathname)}`;
  const signedIn = Boolean(session);

  return (
    <>
      {isLoaded && signedIn ? <MemberShell>{children}</MemberShell> : (
        <div className="mx-auto flex min-h-screen w-full max-w-[1260px] flex-col">
          <div className="w-full flex-1">{children}</div>
          <footer className="flex justify-center px-4 pb-7 pt-6">
            <Link href={feedbackHref} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-600 hover:text-ink">
              <Icon name="feedback" className="h-5 w-5" />{ui("Send feedback")}
            </Link>
          </footer>
        </div>
      )}
      <LoginOpening isLoaded={isLoaded} signedIn={signedIn} />
    </>
  );
}

function LoginOpening({ isLoaded, signedIn }: { isLoaded: boolean; signedIn: boolean }) {
  const previous = useRef<boolean | undefined>(undefined);
  const curtain = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isLoaded) return;
    const justSignedIn = previous.current === false && signedIn;
    previous.current = signedIn;
    const element = curtain.current;
    if (!justSignedIn || !element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Web Animations avoids changing the member layout or its fixed navigation.
    if (typeof element.animate !== "function") return;
    element.style.visibility = "visible";
    const animations = Array.from(element.children).map((panel, index) => panel.animate(
      [{ transform: "translateX(0)" }, { transform: `translateX(${index === 0 ? "-" : ""}101%)` }],
      { duration: 650, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" },
    ));
    const hide = () => { element.style.visibility = "hidden"; };
    Promise.all(animations.map((animation) => animation.finished)).then(hide, hide);
    return () => {
      hide();
      animations.forEach((animation) => animation.cancel());
    };
  }, [isLoaded, signedIn]);

  return (
    <div ref={curtain} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[100] flex invisible">
      <div className="h-full w-1/2 bg-paper" />
      <div className="h-full w-1/2 bg-paper" />
    </div>
  );
}
