// Colors for things on your calendar: soft pastels that go together (and with Rose).
// The same class always gets the same color, so "CS 111 lecture" and "CS 111 lab" match.
// The looks live in app/globals.css (.ev-rose, .ev-sky, …) with light and dark versions.

export const EVENT_COLORS = ["rose", "lavender", "sky", "mint", "peach", "butter", "gray"] as const;
export type EventColor = (typeof EVENT_COLORS)[number];

export const COLOR_NAMES: Record<EventColor, string> = {
  rose: "Rose", lavender: "Lavender", sky: "Sky", mint: "Mint", peach: "Peach", butter: "Butter", gray: "Gray",
};

const COURSE = /\b([A-Za-z]{2,4})\s?-?(\d{3})\b/;

// "CS 111 lecture", "cs111 lab" → "CS111". Anything else → its name, lowercased.
export function courseKey(title: string | null | undefined) {
  const text = (title ?? "").trim();
  const match = text.match(COURSE);
  return match ? `${match[1]}${match[2]}`.toUpperCase() : text.toLowerCase();
}

// "CS 111" for classes, otherwise the name as typed.
export function courseLabel(title: string | null | undefined) {
  const text = (title ?? "").trim();
  const match = text.match(COURSE);
  return match ? `${match[1].toUpperCase()} ${match[2]}` : text;
}

export function isEventColor(value: unknown): value is EventColor {
  return typeof value === "string" && (EVENT_COLORS as readonly string[]).includes(value);
}

// Picked automatically from the class name when no color was chosen (never gray).
export function autoColor(title: string | null | undefined): EventColor {
  let hash = 0;
  for (const char of courseKey(title)) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return EVENT_COLORS[hash % (EVENT_COLORS.length - 1)];
}

// The color to show: the one chosen for this class (on any of its events), else automatic.
export function colorFor(block: { title: string | null; color?: string | null }, all: { title: string | null; color?: string | null }[] = []): EventColor {
  if (isEventColor(block.color)) return block.color;
  const key = courseKey(block.title);
  const chosen = all.find((b) => isEventColor(b.color) && courseKey(b.title) === key)?.color;
  return isEventColor(chosen) ? chosen : autoColor(block.title);
}
