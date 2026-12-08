"use client";

import { Fragment, useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { SignInButton, useSession } from "@clerk/nextjs";
import { useLanguage } from "@/components/LanguageProvider";
import { useSupabase } from "@/lib/supabase/client";
import { shortWhen, timeAgo } from "@/lib/format";
import Avatar from "./Avatar";
import Icon from "./icons";
import { PersonButton } from "./PersonCard";

type Conversation = {
  other_id: string;
  other_name: string | null;
  last_body: string;
  last_at: string;
  last_from_me: boolean;
  unread: number;
  blocked: boolean;
};
type Message = { id: number; sender_id: string; recipient_id: string; body: string; created_at: string; read_at: string | null };
type DbError = { code?: string; message?: string } | null;
type Person = { user_id: string; name: string | null; username: string | null };

const COLUMNS = "id,sender_id,recipient_id,body,created_at,read_at";
const NOT_SET_UP = "Messages aren't set up yet (run the new database file).";
const PAGE = 50;

// Clerk ids look like "user_2abc…". Anything else in the address is ignored.
const isUserId = (id: string | null | undefined): id is string => Boolean(id && /^[A-Za-z0-9_-]{1,64}$/.test(id));
const missingTable = (error: DbError) => ["42P01", "PGRST202", "PGRST205", "42883"].includes(error?.code ?? "");

// Tells the menu's unread count to refresh right away.
export function announceMessagesChanged() {
  window.dispatchEvent(new Event("dm:changed"));
}

// The open conversation lives in the address (/messages?with=<id>), so Back works on phones.
function subscribeToAddress(callback: () => void) {
  window.addEventListener("popstate", callback);
  window.addEventListener("dm:navigate", callback);
  return () => {
    window.removeEventListener("popstate", callback);
    window.removeEventListener("dm:navigate", callback);
  };
}
const readOpenId = () => new URLSearchParams(window.location.search).get("with");
function openConversation(id: string | null) {
  history.pushState(null, "", id ? `/messages?with=${encodeURIComponent(id)}` : "/messages");
  window.dispatchEvent(new Event("dm:navigate"));
}

// Oldest first, one copy of each message, newest version of each (for "Seen").
function merge(current: Message[], incoming: Message[]) {
  const byId = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) byId.set(message.id, message);
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

export default function Messages() {
  const { t: ui } = useLanguage();
  const { isLoaded, session } = useSession();
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return <p role="status" className="muted">{ui("Messages are unavailable while the database is being configured.")}</p>;
  }
  if (!isLoaded) return <p role="status" className="muted">{ui("Loading…")}</p>;
  if (!session) {
    return (
      <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
        <p className="font-semibold">{ui("Messages are for BU students")}</p>
        <p className="muted">{ui("Log in with your @bu.edu email to message other students.")}</p>
        <SignInButton mode="modal">
          <button className="btn-primary">{ui("Log in")}</button>
        </SignInButton>
      </div>
    );
  }
  return <Inbox key={session.id} userId={session.user.id} />;
}

function Inbox({ userId }: { userId: string }) {
  const { t: ui, language } = useLanguage();
  const supabase = useSupabase();
  const [conversations, setConversations] = useState<Conversation[] | null>(null);
  const [error, setError] = useState("");
  const requested = useSyncExternalStore(subscribeToAddress, readOpenId, () => null);
  const openId = isUserId(requested) && requested !== userId ? requested : null;

  // Bumped after you send, read or block, to reload the list right away.
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    let alive = true;
    async function load() {
      const { data, error: loadError } = await supabase.rpc("dm_conversations");
      if (!alive) return;
      if (loadError) {
        setError(missingTable(loadError) ? NOT_SET_UP : "Could not load your messages.");
        setConversations((current) => current ?? []);
        return;
      }
      setError("");
      setConversations((data ?? []) as Conversation[]);
    }
    void load();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 15_000);
    return () => { alive = false; clearInterval(timer); };
  }, [supabase, revision]);

  const open = conversations?.find((conversation) => conversation.other_id === openId);
  // "New message": pick a friend (or anyone by @username). With no chats yet, it's shown right away.
  const [composing, setComposing] = useState(false);
  const empty = conversations !== null && conversations.length === 0;
  const picking = composing || empty;

  return (
    <div className="card grid h-[calc(100dvh-16rem)] min-h-[440px] grid-cols-1 overflow-hidden md:grid-cols-[300px_minmax(0,1fr)] lg:h-[calc(100dvh-12rem)]">
      {/* Conversation list (on phones, hidden while a conversation is open) */}
      <aside aria-label={ui("Conversations")} className={`${openId ? "hidden md:flex" : "flex"} min-h-0 flex-col border-gray-100 md:border-r`}>
        <div className="flex min-h-[52px] items-center justify-between gap-2 border-b border-gray-100 px-4 py-2">
          <h2 className="section-title">{composing ? ui("New message") : ui("Chats")}</h2>
          {!empty && conversations !== null && (
            <button type="button" onClick={() => setComposing((value) => !value)}
              className="btn-ghost py-1.5 text-sm">
              {composing ? ui("Cancel") : <><Icon name="write" className="h-4 w-4" />{ui("New message")}</>}
            </button>
          )}
        </div>
        {error && <p role="alert" className="m-3 rounded-xl bg-gray-50 px-3 py-2 text-sm text-danger">{ui(error)}</p>}
        {conversations === null ? (
          <p role="status" className="muted p-4">{ui("Loading…")}</p>
        ) : picking ? (
          <NewMessage userId={userId} intro={empty} onPick={(id) => { setComposing(false); openConversation(id); }} />
        ) : (
          <ul className="min-h-0 flex-1 divide-y divide-gray-100 overflow-y-auto">
            {conversations.map((conversation) => {
              const current = conversation.other_id === openId;
              const name = conversation.other_name || ui("BU student");
              return (
                <li key={conversation.other_id}>
                  <button type="button" onClick={() => openConversation(conversation.other_id)} aria-current={current ? "true" : undefined}
                    className={`flex w-full items-center gap-3 px-4 py-3 text-left transition ${current ? "bg-brand-soft" : "hover:bg-gray-50"}`}>
                    <Avatar name={conversation.other_name} userId={conversation.other_id} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className={`truncate text-sm ${conversation.unread ? "font-bold" : "font-semibold"}`}>{name}</span>
                        <time dateTime={conversation.last_at} className="shrink-0 text-xs text-gray-500">{timeAgo(conversation.last_at, language)}</time>
                      </span>
                      <span className="mt-0.5 flex items-center gap-2">
                        <span className={`truncate text-sm ${conversation.unread ? "font-semibold text-ink" : "text-gray-500"}`}>
                          {conversation.blocked ? ui("Blocked") : conversation.last_from_me ? ui("You: {0}", { 0: conversation.last_body }) : conversation.last_body}
                        </span>
                        {conversation.unread > 0 && (
                          <span className="ml-auto grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-brand px-1.5 text-[11px] font-bold text-on-brand"
                            aria-label={ui("{0} unread", { 0: conversation.unread })}>{conversation.unread}</span>
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </aside>

      {/* The open conversation */}
      <section className={`${openId ? "flex" : "hidden md:flex"} min-h-0 flex-col`} aria-label={ui("Conversation")}>
        {openId ? (
          <Thread key={openId} userId={userId} otherId={openId} knownName={open?.other_name ?? null}
            onChanged={refresh} />
        ) : (
          <div className="grid flex-1 place-items-center p-8 text-center">
            <div>
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-gray-100 text-gray-500">
                <Icon name="message" className="h-6 w-6" />
              </span>
              <p className="mt-3 font-semibold">{ui("Pick a conversation")}</p>
              <p className="muted mt-1">{ui("Messages are private: only the two of you can read them.")}</p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

// Start a chat: your friends (from Plans), filtered as you type, or anyone by exact @username.
function NewMessage({ userId, intro, onPick }: { userId: string; intro: boolean; onPick: (id: string) => void }) {
  const { t: ui } = useLanguage();
  const supabase = useSupabase();
  const searchId = useId();
  const [friends, setFriends] = useState<Person[] | null>(null);
  const [query, setQuery] = useState("");
  // undefined: not searched yet; null: nobody has that username
  const [found, setFound] = useState<Person | null | undefined>(undefined);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    let alive = true;
    void supabase.rpc("my_friends").then(({ data }: { data: unknown }) => {
      if (!alive) return;
      const rows = (data ?? []) as { friend_id: string; username: string | null; display_name: string | null; status: string }[];
      setFriends(rows.filter((row) => row.status === "accepted")
        .map((row) => ({ user_id: row.friend_id, name: row.display_name, username: row.username })));
    });
    return () => { alive = false; };
  }, [supabase]);

  async function search(event: FormEvent) {
    event.preventDefault();
    const handle = query.trim().toLowerCase().replace(/^@/, "");
    if (!handle) return;
    setSearching(true);
    const { data } = await supabase.rpc("find_user_by_username", { p_username: handle });
    setSearching(false);
    const row = ((data ?? []) as { user_id: string; username: string | null; display_name: string | null }[])[0];
    setFound(row ? { user_id: row.user_id, name: row.display_name, username: row.username } : null);
  }

  const needle = query.trim().toLowerCase().replace(/^@/, "");
  const shown = (friends ?? []).filter((friend) => !needle
    || (friend.name ?? "").toLowerCase().includes(needle) || (friend.username ?? "").toLowerCase().includes(needle));

  const row = (person: Person) => (
    <li key={person.user_id}>
      <button type="button" onClick={() => onPick(person.user_id)}
        className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-gray-50">
        <Avatar name={person.name || person.username} userId={person.user_id} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{person.name || person.username || ui("BU student")}</span>
          {person.username && <span className="block truncate text-xs text-gray-500">@{person.username}</span>}
        </span>
        <Icon name="message" className="h-4 w-4 shrink-0 text-gray-400" />
      </button>
    </li>
  );

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      {intro && (
        <div className="px-4 pt-4">
          <p className="font-semibold">{ui("No messages yet")}</p>
          <p className="muted mt-0.5">{ui("Pick a friend to start a chat.")}</p>
        </div>
      )}
      <form onSubmit={(event) => void search(event)} className="flex items-center gap-2 p-3">
        <label htmlFor={searchId} className="sr-only">{ui("Search your friends or find someone by @username")}</label>
        <input id={searchId} value={query} maxLength={40} autoComplete="off" placeholder={ui("Name or @username")}
          onChange={(event) => { setQuery(event.target.value); setFound(undefined); }}
          className="min-w-0 flex-1 rounded-full border border-gray-200 bg-gray-50 px-3.5 py-2 text-sm text-ink placeholder:text-gray-400 focus:border-brand focus:bg-white focus:outline-none" />
        <button type="submit" disabled={searching || !needle} className="btn-secondary shrink-0 py-2">{ui("Find")}</button>
      </form>
      {found !== undefined && (
        found === null ? (
          <p className="muted px-4 pb-2">{ui("No one has that username.")}</p>
        ) : found.user_id === userId ? (
          <p className="muted px-4 pb-2">{ui("That's you.")}</p>
        ) : (
          <ul className="pb-1">{row(found)}</ul>
        )
      )}
      <p className="px-4 pb-1 pt-1 text-xs font-semibold text-gray-500">{ui("Friends")}</p>
      {friends === null ? (
        <p role="status" className="muted px-4 py-2">{ui("Loading…")}</p>
      ) : friends.length === 0 ? (
        <p className="muted px-4 py-2">
          {ui("No friends yet. Add friends in Plans, or type someone's @username above.")}{" "}
          <Link href="/plans#friends" className="link">{ui("Add friends")}</Link>
        </p>
      ) : shown.length === 0 ? (
        <p className="muted px-4 py-2">{ui("No friends match. Press Find to look up that @username.")}</p>
      ) : (
        <ul className="pb-2">{shown.map(row)}</ul>
      )}
    </div>
  );
}

function Thread({ userId, otherId, knownName, onChanged }: {
  userId: string;
  otherId: string;
  knownName: string | null;
  onChanged: () => void;
}) {
  const { t: ui, language, locale } = useLanguage();
  const supabase = useSupabase();
  const inputId = useId();
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [hasOlder, setHasOlder] = useState(false);
  const [name, setName] = useState<string | null>(knownName);
  const [blocked, setBlocked] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const pair = `and(sender_id.eq.${userId},recipient_id.eq.${otherId}),and(sender_id.eq.${otherId},recipient_id.eq.${userId})`;
  const shownName = name || knownName || ui("BU student");

  const markRead = useCallback(async () => {
    const { error: readError } = await supabase.rpc("dm_mark_read", { p_other: otherId });
    if (!readError) announceMessagesChanged();
  }, [supabase, otherId]);

  // First look: the latest messages, their name, and whether you blocked them.
  useEffect(() => {
    let alive = true;
    (async () => {
      const [latest, lookedUp, block] = await Promise.all([
        supabase.from("direct_messages").select(COLUMNS).or(pair).order("id", { ascending: false }).limit(PAGE),
        supabase.rpc("dm_name", { p_user_id: otherId }),
        supabase.from("dm_blocks").select("blocked_id").eq("blocked_id", otherId).maybeSingle(),
      ]);
      if (!alive) return;
      if (latest.error) {
        setError(missingTable(latest.error) ? NOT_SET_UP : "Could not load this conversation.");
        setMessages([]);
        return;
      }
      const rows = (latest.data ?? []) as Message[];
      setMessages(merge([], rows));
      setHasOlder(rows.length === PAGE);
      if (typeof lookedUp.data === "string" && lookedUp.data) setName(lookedUp.data);
      setBlocked(Boolean(block.data));
      if (rows.some((message) => message.sender_id === otherId && !message.read_at)) {
        await markRead();
        onChanged();
      }
    })();
    return () => { alive = false; };
  }, [supabase, otherId, pair, markRead, onChanged]);

  // While it's open: check for new messages (and "Seen") every few seconds.
  useEffect(() => {
    const timer = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      const { data, error: pollError } = await supabase.from("direct_messages").select(COLUMNS).or(pair)
        .order("id", { ascending: false }).limit(20);
      if (pollError || !data) return;
      const rows = data as Message[];
      setMessages((current) => current ? merge(current, rows) : current);
      if (rows.some((message) => message.sender_id === otherId && !message.read_at)) {
        await markRead();
        onChanged();
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [supabase, otherId, pair, markRead, onChanged]);

  // Keep the newest message in view, unless you scrolled up to read older ones.
  const lastId = messages?.at(-1)?.id;
  useEffect(() => {
    const element = list.current;
    if (element && stickToBottom.current) element.scrollTop = element.scrollHeight;
  }, [lastId]);

  async function loadOlder() {
    const first = messages?.[0]?.id;
    if (!first) return;
    const { data } = await supabase.from("direct_messages").select(COLUMNS).or(pair).lt("id", first)
      .order("id", { ascending: false }).limit(PAGE);
    const rows = (data ?? []) as Message[];
    stickToBottom.current = false;
    setMessages((current) => merge(current ?? [], rows));
    setHasOlder(rows.length === PAGE);
  }

  async function send(event?: FormEvent) {
    event?.preventDefault();
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    setError("");
    const { data, error: sendError } = await supabase.from("direct_messages")
      .insert({ recipient_id: otherId, body }).select(COLUMNS).single();
    setBusy(false);
    if (sendError) {
      if (missingTable(sendError)) setError(NOT_SET_UP);
      else if (sendError.code === "42501") setError("You can't message this person.");
      else if (sendError.code === "P0001" && sendError.message) setError(sendError.message);
      else setError("Couldn't send. Check your connection and try again.");
      return;
    }
    setText("");
    stickToBottom.current = true;
    setMessages((current) => merge(current ?? [], [data as Message]));
    onChanged();
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends, Shift+Enter is a new line. Never while a Korean (IME) word is still being typed.
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && event.keyCode !== 229) {
      event.preventDefault();
      void send();
    }
  }

  async function toggleBlock() {
    setError("");
    if (!blocked) {
      if (!confirm(ui("Block {0}? Neither of you will be able to message the other.", { 0: shownName }))) return;
      const { error: blockError } = await supabase.from("dm_blocks").insert({ blocked_id: otherId });
      if (blockError && blockError.code !== "23505") { setError("Could not update. Try again."); return; }
      await markRead();
      setBlocked(true);
    } else {
      const { error: unblockError } = await supabase.from("dm_blocks").delete().eq("blocked_id", otherId);
      if (unblockError) { setError("Could not update. Try again."); return; }
      setBlocked(false);
    }
    onChanged();
  }

  const lastMine = [...(messages ?? [])].reverse().find((message) => message.sender_id === userId);
  const lastMessage = messages?.at(-1);

  return (
    <>
      <header className="flex items-center gap-2 border-b border-gray-100 px-3 py-2.5">
        <button type="button" onClick={() => openConversation(null)} aria-label={ui("Back to conversations")}
          className="grid h-9 w-9 place-items-center rounded-full text-gray-600 hover:bg-gray-100 md:hidden">
          <Icon name="back" className="h-5 w-5" />
        </button>
        <PersonButton userId={otherId} name={shownName} className="flex min-w-0 items-center gap-2.5 rounded-full pr-2 text-left">
          <Avatar name={shownName} userId={otherId} />
          <span className="truncate font-semibold">{shownName}</span>
        </PersonButton>
        <button type="button" onClick={() => void toggleBlock()}
          className={`ml-auto shrink-0 rounded-full px-3 py-1.5 text-sm font-medium ${blocked ? "bg-gray-100 text-ink hover:bg-gray-200" : "text-gray-500 hover:text-danger"}`}>
          {blocked ? ui("Unblock") : ui("Block")}
        </button>
      </header>

      <div ref={list} onScroll={(event) => {
        const element = event.currentTarget;
        stickToBottom.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80;
      }} className="min-h-0 flex-1 overflow-y-auto px-4 py-4" aria-live="polite">
        {messages === null ? (
          <p role="status" className="muted">{ui("Loading…")}</p>
        ) : messages.length === 0 ? (
          <div className="grid h-full place-items-center text-center">
            <div>
              <div className="flex justify-center"><Avatar name={shownName} userId={otherId} size="lg" /></div>
              <p className="mt-3 font-semibold">{ui("Say hi to {0}", { 0: shownName })}</p>
              <p className="muted mt-1">{ui("Messages are private: only the two of you can read them.")}</p>
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            {hasOlder && (
              <button type="button" onClick={() => void loadOlder()} className="mx-auto mb-2 block text-xs font-medium text-gray-500 underline">
                {ui("Load earlier messages")}
              </button>
            )}
            {messages.map((message, index) => {
              const mine = message.sender_id === userId;
              const previous = messages[index - 1];
              const gap = !previous || Date.parse(message.created_at) - Date.parse(previous.created_at) > 15 * 60_000;
              return (
                <Fragment key={message.id}>
                  {gap && <p className="py-2 text-center text-xs text-gray-500">{shortWhen(message.created_at, language)}</p>}
                  <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                    <p title={new Date(message.created_at).toLocaleString(locale)}
                      className={`max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[15px] leading-snug ${
                        mine ? "rounded-br-md bg-brand text-on-brand" : "rounded-bl-md bg-gray-100 text-ink"}`}>
                      {message.body}
                    </p>
                  </div>
                </Fragment>
              );
            })}
            {lastMine && lastMine === lastMessage && (
              <p className="pt-0.5 text-right text-xs text-gray-500">{lastMine.read_at ? ui("Seen") : ui("Sent")}</p>
            )}
          </div>
        )}
      </div>

      {error && <p role="alert" className="mx-3 mb-1 text-sm text-danger">{ui(error)}</p>}
      {blocked ? (
        <div className="border-t border-gray-100 p-4 text-center text-sm text-gray-600">
          {ui("You blocked {0}. Unblock to send messages again.", { 0: shownName })}
        </div>
      ) : (
        <form onSubmit={(event) => void send(event)} className="flex items-end gap-2 border-t border-gray-100 p-3">
          <label htmlFor={inputId} className="sr-only">{ui("Message")}</label>
          <textarea id={inputId} value={text} maxLength={2000} placeholder={ui("Write a message…")}
            rows={Math.min(5, Math.max(1, text.split("\n").length))}
            onChange={(event) => setText(event.target.value)} onKeyDown={onKeyDown}
            className="min-h-[42px] flex-1 resize-none rounded-2xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-[15px] leading-snug text-ink placeholder:text-gray-400 focus:border-brand focus:bg-white focus:outline-none" />
          <button type="submit" disabled={busy || !text.trim()} className="btn-primary h-[42px] shrink-0">
            <Icon name="message" className="h-4 w-4" />{ui("Send")}
          </button>
        </form>
      )}
    </>
  );
}
