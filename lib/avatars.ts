"use client";

import { useEffect, useSyncExternalStore } from "react";

// Profile photos of other people, asked for in small batches (one request for a whole
// list of posts) and remembered while the page is open. null = no photo, show initials.
const photos = new Map<string, string | null>();
const waiting = new Set<string>();
const loading = new Set<string>();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function load() {
  timer = undefined;
  const ids = [...waiting].slice(0, 100);
  for (const id of ids) { waiting.delete(id); loading.add(id); }
  if (waiting.size) timer = setTimeout(load, 0);
  fetch(`/api/avatars?ids=${ids.map(encodeURIComponent).join(",")}`)
    .then((response) => (response.ok ? response.json() : { avatars: {} }))
    .catch(() => ({ avatars: {} }))
    .then((result: { avatars?: Record<string, string> }) => {
      for (const id of ids) { loading.delete(id); photos.set(id, result.avatars?.[id] ?? null); }
      listeners.forEach((listener) => listener());
    });
}

export function useAvatar(userId: string | null | undefined) {
  const photo = useSyncExternalStore(subscribe, () => (userId ? photos.get(userId) ?? null : null), () => null);
  useEffect(() => {
    if (!userId || photos.has(userId) || waiting.has(userId) || loading.has(userId)) return;
    waiting.add(userId);
    timer ??= setTimeout(load, 20);
  }, [userId]);
  return photo;
}
