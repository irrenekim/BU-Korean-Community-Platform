"use client";

import Link from "next/link";
import { useEffect, useId, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useClerk, useUser } from "@clerk/nextjs";
import Avatar from "@/components/Avatar";
import { useLanguage } from "@/components/LanguageProvider";
import { useSupabase } from "@/lib/supabase/client";
import Icon from "@/components/icons";

type Friendship = { friendship_id: number; friend_id: string; username: string | null; status: "pending" | "accepted"; incoming: boolean };
export type CardStatus = "signed-out" | "me" | "loading" | "none" | "sent" | "incoming" | "friends";

// Wrap someone's photo or name in this: tapping it opens their profile card,
// where you can send a friend request (or answer theirs).
export function PersonButton({ userId, name, className, children }: {
  userId: string | null | undefined; name: string | null | undefined; className?: string; children: ReactNode;
}) {
  const { t: ui } = useLanguage();
  const [open, setOpen] = useState(false);
  if (!userId) return <>{children}</>;
  return (
    <>
      <button type="button" className={className} aria-label={ui("Open {0}’s profile", { 0: name || ui("BU student") })}
        onClick={(event) => { event.preventDefault(); event.stopPropagation(); setOpen(true); }}>
        {children}
      </button>
      {open && <PersonCard userId={userId} name={name ?? null} onClose={() => setOpen(false)} />}
    </>
  );
}

// Loads where you two stand (my_friends) and does the friend actions.
function PersonCard({ userId, name, onClose }: { userId: string; name: string | null; onClose: () => void }) {
  const supabase = useSupabase();
  const { user, isLoaded } = useUser();
  const { openUserProfile } = useClerk();
  // undefined = still loading, null = not friends and no request either way
  const [friendship, setFriendship] = useState<Friendship | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isMe = user?.id === userId;

  useEffect(() => {
    if (!user || isMe) return;
    let ignore = false;
    void supabase.rpc("my_friends").then(({ data, error: loadError }) => {
      if (ignore) return;
      if (loadError) setError("Could not update.");
      setFriendship(((data ?? []) as Friendship[]).find((f) => f.friend_id === userId) ?? null);
    });
    return () => { ignore = true; };
  }, [supabase, userId, user, isMe]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function reload() {
    const { data } = await supabase.rpc("my_friends");
    setFriendship(((data ?? []) as Friendship[]).find((f) => f.friend_id === userId) ?? null);
  }

  // Runs one friend action, then shows the new state.
  async function act(action: () => PromiseLike<{ error: { code?: string } | null }>, failText: string) {
    setBusy(true);
    setError("");
    const { error: actionError } = await action();
    // 23505: a request already exists between you two, so just show it.
    if (actionError && actionError.code !== "23505") setError(failText);
    await reload();
    setBusy(false);
  }

  async function add() {
    // Make sure they see your name on the request, even if you never opened Plans.
    const { data: mine } = await supabase.from("profiles").select("display_name").maybeSingle();
    const myName = (user?.fullName || user?.username || "").slice(0, 60);
    if (!mine?.display_name && myName) await supabase.from("profiles").upsert({ display_name: myName }, { onConflict: "user_id" });
    await act(() => supabase.from("friendships").insert({ addressee_id: userId }), "Could not send the request.");
  }

  const status: CardStatus = !isLoaded ? "loading" : !user ? "signed-out" : isMe ? "me"
    : friendship === undefined ? "loading" : !friendship ? "none"
    : friendship.status === "accepted" ? "friends" : friendship.incoming ? "incoming" : "sent";
  const id = friendship?.friendship_id;

  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/30 p-4"
      onClick={(event) => { event.stopPropagation(); onClose(); }}>
      <PersonCardView userId={userId} name={name} username={friendship?.username ?? null} status={status} busy={busy} error={error}
        messageHref={`/messages?with=${encodeURIComponent(userId)}`}
        onAdd={() => void add()}
        onAccept={() => id && void act(() => supabase.from("friendships").update({ status: "accepted" }).eq("id", id), "Could not accept.")}
        onRemove={() => id && void act(() => supabase.from("friendships").delete().eq("id", id), "Could not update.")}
        onChangePhoto={() => { onClose(); openUserProfile(); }}
        onClose={onClose} />
    </div>,
    document.body,
  );
}

// The card itself: photo, name, and one clear next step.
export function PersonCardView({ userId, name, username, status, busy, error, onAdd, onAccept, onRemove, onChangePhoto, onClose, messageHref }: {
  userId: string; name: string | null; username: string | null; status: CardStatus; busy: boolean; error: string;
  onAdd: () => void; onAccept: () => void; onRemove: () => void; onChangePhoto: () => void; onClose: () => void;
  messageHref?: string;  // "Message" button (the practice page leaves it out)
}) {
  const { t: ui } = useLanguage();
  const titleId = useId();
  const shownName = name || ui("BU student");

  let actions: ReactNode;
  if (status === "signed-out") actions = <p className="muted">{ui("Log in to add friends.")}</p>;
  else if (status === "loading") actions = <p className="muted">{ui("Loading…")}</p>;
  else if (status === "me") {
    actions = (
      <>
        <p className="muted">{ui("This is you.")}</p>
        <button type="button" onClick={onChangePhoto} className="btn-secondary w-full">{ui("Change photo")}</button>
      </>
    );
  } else if (status === "none") {
    actions = <button type="button" autoFocus disabled={busy} onClick={onAdd} className="btn-primary w-full">{ui("Add friend")}</button>;
  } else if (status === "friends") {
    actions = (
      <>
        <p className="text-sm font-semibold text-green-700">✓ {ui("You’re friends.")}</p>
        <Link href="/plans#find" onClick={onClose} className="btn-secondary w-full">{ui("Find a time")}</Link>
      </>
    );
  } else if (status === "incoming") {
    actions = (
      <>
        <p className="muted">{ui("{0} sent you a friend request.", { 0: shownName })}</p>
        <div className="flex gap-2">
          <button type="button" disabled={busy} onClick={onAccept} className="btn-primary flex-1">{ui("Accept")}</button>
          <button type="button" disabled={busy} onClick={onRemove} className="btn-secondary flex-1">{ui("Decline")}</button>
        </div>
      </>
    );
  } else {
    actions = (
      <>
        <p className="muted">{ui("Friend request sent.")}</p>
        <button type="button" disabled={busy} onClick={onRemove} className="btn-secondary w-full">{ui("Cancel request")}</button>
      </>
    );
  }

  return (
    <div role="dialog" aria-modal="true" aria-labelledby={titleId} onClick={(event) => event.stopPropagation()}
      className="relative w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-xl ring-1 ring-gray-200">
      <button type="button" onClick={onClose} aria-label={ui("Close")}
        className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full text-xl text-gray-500 hover:bg-gray-100">×</button>
      <div className="flex justify-center"><Avatar name={shownName} userId={userId} size="lg" /></div>
      <h2 id={titleId} className="mt-3 text-xl font-extrabold tracking-tight">{shownName}</h2>
      {username && <p className="text-sm text-gray-500">@{username}</p>}
      <div className="mt-5 space-y-2">
        {actions}
        {messageHref && !["signed-out", "loading", "me"].includes(status) && (
          <Link href={messageHref} onClick={onClose} className="btn-secondary w-full">
            <Icon name="message" className="h-4 w-4" />{ui("Message")}
          </Link>
        )}
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-danger">{ui(error)}</p>}
    </div>
  );
}
