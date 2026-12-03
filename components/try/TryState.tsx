"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { CategorySlug } from "@/lib/categories";
import type { Kind } from "@/lib/feedback";
import type { draftRows } from "@/lib/schedule";
import {
  EVENTS, FRIENDS, MY_BLOCKS, POSTS,
  type DemoBlock, type DemoComment, type DemoEvent, type DemoPost,
} from "@/lib/tryDemo";

// Everything the practice page remembers while it's open. Nothing is saved anywhere.

export const ME = "__me";
export type TabId = "home" | "academics" | "sports" | "housing" | "plans" | "settings";
export const TABS: TabId[] = ["home", "academics", "sports", "housing", "plans", "settings"];
export type PlansTab = "week" | "find" | "friends";
export type DemoPlan = { id: number; weekday: number; start: number; end: number; with: string[] };
export type DemoFeedback = { id: number; kind: Kind; page: string | null; message: string; status: "new" | "seen" | "fixed"; minutesAgo: number };
export type Follow = { category: CategorySlug; filter: string };
export type FindState = { with: string[]; minutes: number; weekday: number; pick: number | null };

type Store = ReturnType<typeof useStore>;
const TryContext = createContext<Store | null>(null);

export function useTry() {
  const value = useContext(TryContext);
  if (!value) throw new Error("useTry must be used inside TryProvider");
  return value;
}

export function TryProvider({ initial, children }: { initial: { tab: TabId; find: FindState; embedded?: boolean }; children: ReactNode }) {
  const store = useStore(initial);
  return <TryContext.Provider value={store}>{children}</TryContext.Provider>;
}

let nextId = 1000;
const newId = () => ++nextId;

function useStore(initial: { tab: TabId; find: FindState; embedded?: boolean }) {
  const [tab, setTabState] = useState<TabId>(initial.tab);
  const [plansTab, setPlansTab] = useState<PlansTab>(initial.tab === "plans" ? "find" : "week");
  const [focusPost, setFocusPost] = useState<number | null>(null);
  const [posts, setPosts] = useState<DemoPost[]>(POSTS);
  const [events, setEvents] = useState<DemoEvent[]>(EVENTS);
  const [follows, setFollows] = useState<Follow[]>([{ category: "academics", filter: "CAS" }]);
  const [feedback, setFeedback] = useState<DemoFeedback[]>([
    { id: 1, kind: "idea", page: "Plans", message: "Could Find a time also suggest weekends?", status: "seen", minutesAgo: 2880 },
  ]);
  const [blocks, setBlocks] = useState<DemoBlock[]>(MY_BLOCKS);
  const [friends, setFriends] = useState<string[]>(FRIENDS.map((f) => f.id));
  const [incoming, setIncoming] = useState<string[]>(["woojoo"]);
  const [sent, setSent] = useState<string[]>([]);
  const [username, setUsername] = useState<string | null>(null);
  const [usernameChanges, setUsernameChanges] = useState(0);
  const [plans, setPlans] = useState<DemoPlan[]>([]);
  const [find, setFind] = useState<FindState>(initial.find);

  return useMemo(() => {
    function setTab(next: TabId) {
      setTabState(next);
      // On the front page the practice site sits in a box; don't move the whole page.
      if (!initial.embedded) window.scrollTo({ top: 0, behavior: "smooth" });
    }
    const updatePost = (id: number, change: (post: DemoPost) => DemoPost) =>
      setPosts((list) => list.map((post) => (post.id === id ? change(post) : post)));

    return {
      tab, setTab, plansTab, setPlansTab, focusPost, setFocusPost,
      posts, events, follows, feedback, blocks, friends, incoming, sent, username, usernameChanges, plans, find, setFind,

      addPost(category: CategorySlug, tag: string, title: string, body: string) {
        setPosts((list) => [{ id: newId(), category, tag, title, body, author: null, minutesAgo: 0, comments: [] }, ...list]);
      },
      editPost(id: number, tag: string, title: string, body: string) {
        updatePost(id, (post) => ({ ...post, tag, title, body }));
      },
      deletePost(id: number) {
        setPosts((list) => list.filter((post) => post.id !== id));
      },
      addComment(postId: number, body: string, options: { parentId?: number; isPrivate: boolean; to: string | null }) {
        const comment: DemoComment = { id: newId(), author: null, body, minutesAgo: 0, isPrivate: options.isPrivate, to: options.to, parentId: options.parentId };
        updatePost(postId, (post) => ({ ...post, comments: [...post.comments, comment] }));
      },
      deleteComment(postId: number, commentId: number) {
        updatePost(postId, (post) => ({ ...post, comments: post.comments.filter((c) => c.id !== commentId && c.parentId !== commentId) }));
      },
      report(postId: number, reason: string) {
        updatePost(postId, (post) => ({ ...post, reported: reason }));
      },
      withdrawReport(postId: number) {
        updatePost(postId, (post) => ({ ...post, reported: undefined }));
      },
      toggleFollow(category: CategorySlug, filter: string) {
        setFollows((list) => list.some((f) => f.category === category && f.filter === filter)
          ? list.filter((f) => !(f.category === category && f.filter === filter))
          : [...list, { category, filter }]);
      },
      join(eventId: number) {
        setEvents((list) => list.map((e) => {
          if (e.id !== eventId || e.going.includes(ME) || e.waitlist.includes(ME)) return e;
          return e.going.length < e.capacity ? { ...e, going: [...e.going, ME] } : { ...e, waitlist: [...e.waitlist, ME] };
        }));
      },
      leave(eventId: number) {
        setEvents((list) => list.map((e) => {
          if (e.id !== eventId) return e;
          if (e.waitlist.includes(ME)) return { ...e, waitlist: e.waitlist.filter((n) => n !== ME) };
          const going = e.going.filter((n) => n !== ME);
          // The first person on the waitlist gets the open spot.
          return e.waitlist.length ? { ...e, going: [...going, e.waitlist[0]], waitlist: e.waitlist.slice(1) } : { ...e, going };
        }));
      },
      // Save a whole series at once (one row per weekday), replacing the old rows.
      saveSeries(oldIds: number[], rows: ReturnType<typeof draftRows>) {
        setBlocks((list) => [
          ...list.filter((b) => !oldIds.includes(b.id)),
          ...rows.map((r) => ({ id: newId(), title: r.title, weekday: r.weekday, start: r.start_min, end: r.end_min, showName: r.is_public,
            on_date: r.on_date, starts_on: r.starts_on, repeat_until: r.repeat_until, location: r.location, notes: r.notes, color: r.color })),
        ]);
      },
      deleteBlocks(ids: number[]) {
        setBlocks((list) => list.filter((b) => !ids.includes(b.id)));
      },
      recolor(ids: number[], color: string) {
        setBlocks((list) => list.map((b) => (ids.includes(b.id) ? { ...b, color } : b)));
      },
      chooseUsername(next: string) {
        if (username) setUsernameChanges((n) => n + 1);
        setUsername(next);
      },
      sendRequest(id: string) {
        setSent((list) => (list.includes(id) ? list : [...list, id]));
        // In the practice page, people accept right away.
        window.setTimeout(() => {
          setSent((list) => list.filter((x) => x !== id));
          setFriends((list) => (list.includes(id) ? list : [...list, id]));
        }, 1500);
      },
      accept(id: string) {
        setIncoming((list) => list.filter((x) => x !== id));
        setFriends((list) => [...list, id]);
      },
      decline(id: string) {
        setIncoming((list) => list.filter((x) => x !== id));
      },
      removeFriend(id: string) {
        setFriends((list) => list.filter((x) => x !== id));
        setFind((f) => ({ ...f, with: f.with.filter((x) => x !== id), pick: null }));
      },
      makePlan(plan: Omit<DemoPlan, "id">) {
        setPlans((list) => [...list, { ...plan, id: newId() }]);
      },
      sendFeedback(kind: Kind, page: string | null, message: string) {
        setFeedback((list) => [{ id: newId(), kind, page, message, status: "new", minutesAgo: 0 }, ...list]);
      },
    };
  }, [tab, plansTab, focusPost, posts, events, follows, feedback, blocks, friends, incoming, sent, username, usernameChanges, plans, find, initial.embedded]);
}

export const isoMinutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
export function eventIso(daysAhead: number, hour: number) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}
