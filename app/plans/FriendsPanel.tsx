"use client";

import { useLanguage } from "@/components/LanguageProvider";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useSupabase } from "@/lib/supabase/client";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import Icon from "@/components/icons";
import type { Friend } from "./usePlans";

const MAX_CHANGES = 3;
const CHANGE_WINDOW_DAYS = 30;

// Pick your @username, add friends by username or invite link, answer requests.
export default function FriendsPanel({ friends, username, myName, onChange }: {
  friends: Friend[];
  username: string | null;
  myName: string;
  onChange: () => void;
}) {
  const { t: ui, locale } = useLanguage();
  const supabase = useSupabase();
  const [handle, setHandle] = useState("");
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string; values?: Record<number, string> } | null>(null);
  const [nameMessage, setNameMessage] = useState<typeof message>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  // Username: the name waiting for a "yes, that's me", the change form, and recent changes.
  const [confirming, setConfirming] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [recentChanges, setRecentChanges] = useState<string[] | null>(null);

  const loadChanges = useCallback(async () => {
    const since = new Date(Date.now() - CHANGE_WINDOW_DAYS * 86_400_000).toISOString();
    const { data, error } = await supabase.from("username_changes").select("changed_at").gte("changed_at", since).order("changed_at");
    // No table yet means the limit isn't set up in Supabase, so don't offer changes.
    setRecentChanges(error ? null : (data ?? []).map((row: { changed_at: string }) => row.changed_at));
  }, [supabase]);

  useEffect(() => {
    if (!username) return;
    let ignore = false;
    const since = new Date(Date.now() - CHANGE_WINDOW_DAYS * 86_400_000).toISOString();
    void supabase.from("username_changes").select("changed_at").gte("changed_at", since).order("changed_at")
      .then(({ data, error }) => {
        if (!ignore) setRecentChanges(error ? null : (data ?? []).map((row: { changed_at: string }) => row.changed_at));
      });
    return () => { ignore = true; };
  }, [supabase, username]);

  const changesLeft = recentChanges ? Math.max(0, MAX_CHANGES - recentChanges.length) : 0;
  const nextChangeOn = recentChanges && changesLeft === 0 && recentChanges[0]
    ? new Date(Date.parse(recentChanges[0]) + CHANGE_WINDOW_DAYS * 86_400_000).toLocaleDateString(locale, { month: "long", day: "numeric" })
    : "";

  // Someone opened an invite link like /plans?add=irene
  const invitedBy = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("add");

  const accepted = friends.filter((f) => f.status === "accepted");
  const incoming = friends.filter((f) => f.status === "pending" && f.incoming);
  const sent = friends.filter((f) => f.status === "pending" && !f.incoming);

  // Step 1 of picking or changing: check the format, then ask "is this really you?"
  function pickUsername(event: FormEvent) {
    event.preventDefault();
    const clean = handle.trim().toLowerCase().replace(/^@/, "");
    if (!/^[a-z0-9_.]{3,20}$/.test(clean)) {
      return setNameMessage({ ok: false, text: "Use 3–20 letters, numbers, dots or underscores." });
    }
    if (clean === username) return setNameMessage({ ok: false, text: "That's already your username." });
    setNameMessage(null);
    setConfirming(clean);
  }

  // Step 2: they said yes, save it.
  async function saveUsername() {
    if (!confirming) return;
    const clean = confirming;
    setBusy(true);
    const { error } = await supabase.from("profiles").upsert(
      username ? { username: clean } : { username: clean, display_name: myName.slice(0, 60) },
      { onConflict: "user_id" },
    );
    setBusy(false);
    setConfirming(null);
    if (error) {
      if (error.message?.includes("username_change_limit")) {
        await loadChanges();
        return setNameMessage({ ok: false, text: "You’ve used all 3 changes for the last 30 days." });
      }
      return setNameMessage({ ok: false, text: error.code === "23505" ? "@{0} is taken. Try another." : "Could not save. Try again.", values: {0: clean} });
    }
    setEditing(false);
    setHandle("");
    setNameMessage({ ok: true, text: "You're @{0}.", values: {0: clean} });
    if (username) await loadChanges();
    onChange();
  }

  // The input + warning + confirm step, used for the first pick and for changes.
  function usernameForm(changing: boolean) {
    if (confirming) {
      return (
        <div role="alertdialog" aria-labelledby="confirm-username" className="space-y-3 rounded-2xl bg-brand-soft p-4">
          <p id="confirm-username" className="font-bold text-brand-dark">{ui("Use @{0} as your username?", {0: confirming})}</p>
          <p className="text-sm text-gray-700">
            {changing
              ? ui("Friends will find you by @{0}. Your old invite link will stop working. This uses 1 of your {1} changes left.", {0: confirming, 1: changesLeft})
              : ui("Friends will find you by @{0}. You can only change it 3 times in 30 days, so make sure it’s your own name.", {0: confirming})}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => void saveUsername()} className="btn-primary">{ui("Yes, I’m @{0}", {0: confirming})}</button>
            <button type="button" disabled={busy} onClick={() => setConfirming(null)} className="btn-secondary">{ui("Edit")}</button>
          </div>
        </div>
      );
    }
    return (
      <form onSubmit={pickUsername} className="space-y-3">
        <p className="rounded-xl bg-gray-100 px-3 py-2 text-sm text-gray-700">
          {ui("This is your own @username, the name friends search to add you. Use your name or BU login, not a friend’s.")}
        </p>
        <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 focus-within:border-brand">
          <span className="text-gray-400">@</span>
          <input autoFocus value={handle} onChange={(e) => setHandle(e.target.value)} maxLength={20} placeholder={ui("irenekim")}
            aria-label={ui("Username")} autoComplete="off" autoCapitalize="none" spellCheck={false}
            className="min-w-0 flex-1 bg-transparent py-2.5 outline-none" />
        </div>
        {nameMessage && <p role="status" className={`text-sm ${nameMessage.ok ? "text-green-700" : "text-danger"}`}>{ui(nameMessage.text, nameMessage.values)}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy || !handle.trim()} className="btn-primary">{changing ? ui("Continue") : ui("Save username")}</button>
          {changing && <button type="button" onClick={() => { setEditing(false); setHandle(""); setNameMessage(null); }} className="btn-secondary">{ui("Cancel")}</button>}
        </div>
      </form>
    );
  }

  async function addFriend(raw: string) {
    const clean = raw.trim().toLowerCase().replace(/^@/, "");
    if (!clean) return;
    setBusy(true);
    setMessage(null);
    const { data: found } = await supabase.rpc("find_user_by_username", { p_username: clean });
    const person = (found ?? [])[0] as { user_id: string; display_name: string | null } | undefined;
    if (!person) {
      setBusy(false);
      return setMessage({ ok: false, text: "No one is @{0} yet. Check the spelling, or send them your invite link.", values: {0: clean} });
    }
    if (clean === username) {
      setBusy(false);
      return setMessage({ ok: false, text: "That's you!" });
    }
    const { error } = await supabase.from("friendships").insert({ addressee_id: person.user_id });
    setBusy(false);
    if (error) {
      return setMessage({ ok: false, text: error.code === "23505" ? "You and @{0} are already friends or have a request open." : "Could not send the request.", values: {0: clean} });
    }
    setSearch("");
    setMessage({ ok: true, text: "Request sent to @{0}.", values: {0: clean} });
    onChange();
  }

  async function accept(id: number) {
    const { error } = await supabase.from("friendships").update({ status: "accepted" }).eq("id", id);
    if (error) setMessage({ ok: false, text: "Could not accept." });
    onChange();
  }

  async function remove(id: number, confirmText?: string) {
    if (confirmText && !confirm(ui(confirmText))) return;
    const { error } = await supabase.from("friendships").delete().eq("id", id);
    if (error) setMessage({ ok: false, text: "Could not update." });
    onChange();
  }

  const inviteLink = username && typeof window !== "undefined" ? `${window.location.origin}/plans?add=${username}` : "";

  // Step 1: everyone needs a @username before adding friends
  if (!username) {
    return (
      <div className="card mx-auto max-w-lg space-y-4 p-6">
        <div>
          <h2 className="section-title">{ui("Pick your @username")}</h2>
          <p className="muted mt-1">{ui("Friends add you with it. You can use your name or your BU login.")}</p>
        </div>
        {usernameForm(false)}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-6">
        {invitedBy && invitedBy !== username && !friends.some((f) => f.username === invitedBy) && (
          <div className="card flex flex-wrap items-center justify-between gap-3 p-5 ring-2 ring-brand/30">
            <p><span className="font-bold">@{invitedBy}</span>{ui("invited you to be friends.")}</p>
            <button type="button" disabled={busy} onClick={() => void addFriend(invitedBy)} className="btn-primary">{ui("Add friend")}</button>
          </div>
        )}

        <form onSubmit={(e) => { e.preventDefault(); void addFriend(search); }} className="card space-y-3 p-5">
          <h2 className="section-title">{ui("Add a friend")}</h2>
          <div className="flex gap-2">
            <div className="flex flex-1 items-center gap-1 rounded-full bg-gray-100 px-4 focus-within:ring-2 focus-within:ring-brand">
              <span className="text-gray-400">@</span>
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={ui("their username")} aria-label={ui("Friend's username")} autoComplete="off" autoCapitalize="none" spellCheck={false} data-1p-ignore
                className="min-w-0 flex-1 bg-transparent py-2.5 text-sm outline-none" />
            </div>
            <button type="submit" disabled={busy || !search.trim()} className="btn-primary">{ui("Send request")}</button>
          </div>
          {message && <p role="status" className={`text-sm ${message.ok ? "text-green-700" : "text-danger"}`}>{ui(message.text, message.values)}</p>}
        </form>

        {incoming.length > 0 && (
          <section className="card p-5">
            <h2 className="section-title">{ui("Requests for you")}</h2>
            <ul className="mt-3 divide-y divide-gray-100">
              {incoming.map((f) => (
                <li key={f.friendship_id} className="flex items-center gap-3 py-3">
                  <Avatar name={f.display_name || f.username} userId={f.friend_id} />
                  <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{f.display_name || f.username || ui("BU student")}</span>
                    {f.username && <span className="text-sm text-gray-500">@{f.username}</span>}</span>
                  <button type="button" onClick={() => void accept(f.friendship_id)} className="btn-primary px-3 py-1.5">{ui("Accept")}</button>
                  <button type="button" onClick={() => void remove(f.friendship_id)} className="btn-secondary px-3 py-1.5">{ui("Decline")}</button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="card p-5">
          <h2 className="section-title">{ui("Friends ")}<span className="font-normal text-gray-500">{accepted.length}</span></h2>
          {accepted.length === 0 ? (
            <p className="muted mt-2">{ui("No friends yet. Add someone by @username or share your invite link.")}</p>
          ) : (
            <ul className="mt-3 divide-y divide-gray-100">
              {accepted.map((f) => (
                <li key={f.friendship_id} className="flex items-center gap-3 py-3">
                  <Avatar name={f.display_name || f.username} userId={f.friend_id} />
                  <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{f.display_name || f.username || ui("BU student")}</span>
                    {f.username && <span className="text-sm text-gray-500">@{f.username}</span>}</span>
                  <Link href={`/messages?with=${encodeURIComponent(f.friend_id)}`} className="btn-secondary px-3 py-1.5 text-sm">
                    <Icon name="message" className="h-4 w-4" />{ui("Message")}
                  </Link>
                  <button type="button" onClick={() => void remove(f.friendship_id, ui("Remove @{0} from your friends?", {0: f.username ?? ""}))}
                    className="btn-ghost text-sm">{ui("Remove")}</button>
                </li>
              ))}
            </ul>
          )}
          {sent.length > 0 && (
            <p className="muted mt-3">{ui("Waiting for: ")}{sent.map((f) => (
              <span key={f.friendship_id} className="mr-2 inline-flex items-center gap-1">{f.username ? `@${f.username}` : f.display_name || ui("BU student")}
                <button type="button" aria-label={ui("Cancel request to {0}", { 0: f.username })} onClick={() => void remove(f.friendship_id)}
                  className="link">{ui("cancel")}</button></span>
            ))}</p>
          )}
        </section>
      </div>

      <aside className="space-y-4">
        <section className="card p-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="section-title min-w-0 truncate">{ui("You’re @{0}", {0: username})}</h2>
            {recentChanges && !editing && changesLeft > 0 && (
              <button type="button" onClick={() => { setEditing(true); setNameMessage(null); }} className="shrink-0 text-sm link">{ui("Change")}</button>
            )}
          </div>
          {editing ? (
            <div className="mt-3 space-y-2">
              <p className="muted">{ui("{0} of 3 changes left in the last 30 days.", {0: changesLeft})}</p>
              {usernameForm(true)}
            </div>
          ) : (
            <>
              {nameMessage && <p role="status" className={`mt-1 text-sm ${nameMessage.ok ? "text-green-700" : "text-danger"}`}>{ui(nameMessage.text, nameMessage.values)}</p>}
              {recentChanges && changesLeft === 0 && (
                <p className="muted mt-1">{ui("You’ve used all 3 username changes. You can change it again on {0}.", {0: nextChangeOn})}</p>
              )}
              <p className="muted mt-1">{ui("Send this link. Anyone with a BU account who opens it can add you in one tap.")}</p>
              <div className="mt-3 flex items-center gap-2 rounded-xl bg-gray-100 px-3 py-2">
                <span className="min-w-0 flex-1 truncate text-sm">{inviteLink}</span>
                <button type="button" onClick={() => { void navigator.clipboard.writeText(inviteLink); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
              className="link shrink-0 text-sm">{copied ? ui("Copied") : ui("Copy")}</button>
              </div>
            </>
          )}
        </section>
        <section className="card p-5">
          <h2 className="section-title">{ui("What friends can see")}</h2>
          <p className="muted mt-1">{ui("Only when you’re busy, not what you’re doing, unless you turn on “Show the name to friends” for a class. Games you RSVP to are public on Sports anyway.")}</p>
        </section>
      </aside>
    </div>
  );
}
