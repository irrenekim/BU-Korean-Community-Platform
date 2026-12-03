// Sample people, posts, games and schedules for the /try practice page and the
// front page demo. Nothing here touches the database.
import { mergeBusy, type Block } from "./schedule";
import type { CategorySlug } from "./categories";

export type DemoComment = {
  id: number;
  author: string | null; // null = you
  body: string;
  isPrivate?: boolean;
  to?: string | null; // who a private comment or reply is for (null = you)
  parentId?: number;
  minutesAgo: number;
};

export type DemoPost = {
  id: number;
  category: CategorySlug;
  tag: string;
  title: string;
  body: string;
  author: string | null; // null = you
  minutesAgo: number;
  comments: DemoComment[];
  reported?: string; // reason, if you reported it
};

export type DemoEvent = {
  id: number;
  sport: string;
  title: string;
  daysAhead: number;
  hour: number;
  location: string;
  capacity: number;
  going: string[];
  waitlist: string[];
};

export type Span = { start: number; end: number };

export const FRIENDS = [
  { id: "minji", name: "Minji", initials: "MJ" },
  { id: "jaehyun", name: "Jaehyun", initials: "JH" },
  { id: "soyeon", name: "Soyeon", initials: "SY" },
  { id: "dohyun", name: "Dohyun", initials: "DH" },
] as const;
export type FriendId = (typeof FRIENDS)[number]["id"];

// Other people you could add by @username on the Friends tab.
export const DIRECTORY: Record<string, string> = { woojoo: "Woojoo", seojin: "Seojin", hyejin: "Hyejin" };

// Weekday (1 = Mon … 5 = Fri) → busy times, in minutes after midnight.
export const FRIEND_BUSY: Record<FriendId, Record<number, [number, number][]>> = {
  minji: { 1: [[540, 650], [900, 990]], 2: [[480, 600], [900, 960], [1020, 1110]], 3: [[600, 720], [1080, 1200]], 4: [[480, 600], [840, 930]], 5: [[660, 780]] },
  jaehyun: { 1: [[600, 720], [1140, 1200]], 2: [[600, 720], [870, 930], [1140, 1200]], 3: [[540, 630], [780, 900]], 4: [[600, 720], [1020, 1140]], 5: [[540, 600], [960, 1080]] },
  soyeon: { 1: [[720, 810], [990, 1080]], 2: [[660, 720], [810, 840], [990, 1080]], 3: [[480, 570], [930, 1020]], 4: [[720, 810], [990, 1080]], 5: [[720, 840]] },
  dohyun: { 1: [[480, 540], [840, 960]], 2: [[540, 660], [1200, 1290]], 3: [[660, 780], [1110, 1200]], 4: [[540, 660], [900, 960]], 5: [[600, 720], [1140, 1260]] },
};

export type DemoBlock = {
  id: number; title: string; weekday: number; start: number; end: number; showName: boolean;
  on_date?: string | null; starts_on?: string | null; repeat_until?: string | null; location?: string | null; notes?: string | null;
  color?: string | null;
};

// The practice blocks in the same shape as the real ones.
export function toBlock(b: DemoBlock): Block {
  return { id: b.id, title: b.title, weekday: b.weekday, start_min: b.start, end_min: b.end, is_public: b.showName,
    on_date: b.on_date ?? null, starts_on: b.starts_on ?? null, repeat_until: b.repeat_until ?? null, location: b.location ?? null, notes: b.notes ?? null,
    color: b.color ?? null };
}

export const MY_BLOCKS: DemoBlock[] = [
  { id: 1, title: "EC 101 lecture", weekday: 2, start: 570, end: 645, showName: true, location: "CAS 522", color: "sky" },
  { id: 2, title: "EC 101 lecture", weekday: 4, start: 570, end: 645, showName: true, location: "CAS 522", color: "sky" },
  { id: 3, title: "CS 111 lab", weekday: 2, start: 840, end: 915, showName: false, location: "CDS", color: "lavender" },
  { id: 4, title: "Shift at work", weekday: 2, start: 1080, end: 1170, showName: false, color: "peach" },
  { id: 8, title: "KSA club meeting", weekday: 4, start: 1140, end: 1230, showName: true, location: "GSU", color: "mint" },
  { id: 5, title: "CS 111 lecture", weekday: 1, start: 780, end: 855, showName: true, color: "lavender" },
  { id: 6, title: "CS 111 lecture", weekday: 3, start: 780, end: 855, showName: true, color: "lavender" },
  { id: 7, title: "CS 111 lecture", weekday: 5, start: 780, end: 855, showName: true, color: "lavender" },
];

export const POSTS: DemoPost[] = [
  { id: 1, category: "academics", tag: "CAS · Economics · EC 101", title: "EC 101 midterm study group", body: "Thursday 7pm at Mugar, 2nd floor. Bring last year’s midterm if you have it!", author: "Dohyun", minutesAgo: 12,
    comments: [
      { id: 101, author: "Minji", body: "I’m in! Can we start at 7:15? My lab runs late.", minutesAgo: 8 },
      { id: 102, author: "Dohyun", body: "Sure, 7:15 works.", parentId: 101, minutesAgo: 5 },
    ] },
  { id: 2, category: "academics", tag: "CDS · Computer Science · CS 111", title: "CS 111 lab 6 help session", body: "A few of us are working through lab 6 at CDS tonight around 8. Come by.", author: "Jiwon", minutesAgo: 95, comments: [] },
  { id: 3, category: "academics", tag: "Questrom · Finance · FE 323", title: "Anyone taking FE 323 next semester?", body: "Thinking of taking it with Prof. Lee. How heavy is the workload?", author: "Wonwoo", minutesAgo: 300,
    comments: [{ id: 103, author: "Seojin", body: "Heavy but worth it. The cases are fun.", minutesAgo: 240 }] },
  { id: 4, category: "academics", tag: "CAS · Economics · EC 101", title: "Selling my EC 101 textbook — $40", body: "Mankiw, 9th edition. Barely used, no highlighting. DM me!", author: "Promo Deals", minutesAgo: 30, comments: [] },
  { id: 5, category: "sports", tag: "Soccer", title: "Pickup soccer, need 4 more", body: "Sunday 2pm at Nickerson Field. All levels, just come have fun.", author: "Woojoo", minutesAgo: 60,
    comments: [{ id: 104, author: "Jaehyun", body: "Bringing two friends!", minutesAgo: 40 }] },
  { id: 6, category: "sports", tag: "Badminton", title: "Badminton doubles partner?", body: "Looking for a doubles partner for Thursday nights at FitRec.", author: "Hyejin", minutesAgo: 600, comments: [] },
  { id: 7, category: "housing", tag: "Allston", title: "Spring sublet, 1 room in a 3BR", body: "January to May, furnished, 5 minutes to West Campus. $1,150/month with utilities.", author: "Soyoung", minutesAgo: 180,
    comments: [{ id: 105, author: "Minseo", body: "Is it still available? Are pets OK?", minutesAgo: 120 }] },
  { id: 8, category: "housing", tag: "Brighton", title: "Looking for a roommate for Fall 2027", body: "Near Cleveland Circle. Quiet, non-smoker, cooks a lot.", author: "Hyejin", minutesAgo: 1440, comments: [] },
];

export const EVENTS: DemoEvent[] = [
  { id: 1, sport: "Soccer", title: "Pickup soccer", daysAhead: 3, hour: 14, location: "Nickerson Field", capacity: 10, going: ["Woojoo", "Jaehyun", "Minji", "Taeyang", "Jisoo", "Wonwoo"], waitlist: [] },
  { id: 2, sport: "Basketball", title: "3v3 basketball", daysAhead: 1, hour: 21, location: "FitRec court 3", capacity: 6, going: ["Dohyun", "Seojin", "Minho", "Jiwon", "Taeyang", "Hyunwoo"], waitlist: ["Junho"] },
  { id: 3, sport: "Badminton", title: "Badminton doubles", daysAhead: 2, hour: 19, location: "FitRec", capacity: 8, going: ["Hyejin", "Soyeon", "Minseo"], waitlist: [] },
];

export const FILTERS: Record<CategorySlug, string[]> = {
  academics: ["CAS", "CDS", "Questrom", "ENG"],
  sports: ["Soccer", "Basketball", "Badminton"],
  housing: ["Allston", "Brighton", "Fenway"],
};

export const TAG_CHOICES: Record<CategorySlug, string[]> = {
  academics: ["CAS · Economics · EC 101", "CDS · Computer Science · CS 111", "Questrom · Finance · FE 323", "ENG · Mechanical Engineering"],
  sports: ["Soccer", "Basketball", "Badminton", "Volleyball"],
  housing: ["Allston", "Brighton", "Fenway", "Back Bay"],
};

export const DAY_FROM = 8 * 60;
export const DAY_TO = 22 * 60;

// Gaps of at least `minutes` between 8 AM and 10 PM where nobody is busy.
export function freeWindows(busy: Span[], minutes: number, from = DAY_FROM, to = DAY_TO): Span[] {
  const slots: Span[] = [];
  let cursor = from;
  for (const b of mergeBusy(busy)) {
    if (b.end <= cursor) continue;
    if (b.start >= to) break;
    if (b.start - cursor >= minutes) slots.push({ start: cursor, end: b.start });
    cursor = Math.max(cursor, b.end);
  }
  if (to - cursor >= minutes) slots.push({ start: cursor, end: to });
  return slots;
}

export function friendBusy(id: FriendId, weekday: number): Span[] {
  return (FRIEND_BUSY[id][weekday] ?? []).map(([start, end]) => ({ start, end }));
}
