// "Up next" on the dashboard: which timeline item comes next, and how long
// until it starts. Pure, so it's unit-tested; the page passes in `now`.

import type { TimelineItem } from "@/content/timeline";

export type UpNext =
  /** before event day: show the first item and the date */
  | { kind: "before"; item: TimelineItem; index: number }
  /** event day: the next item and the seconds until it starts */
  | { kind: "soon"; item: TimelineItem; index: number; seconds: number }
  /** after the last item has started */
  | { kind: "done"; item: TimelineItem; index: number };

/** Date ("YYYY-MM-DD") and seconds since midnight of `now` in the venue's time zone. */
export function venueClock(now: Date, timeZone: string): { date: string; seconds: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, seconds: +parts.hour * 3600 + +parts.minute * 60 + +parts.second };
}

const startOf = (item: TimelineItem) => {
  const [h, m] = item.time.split(":").map(Number);
  return h * 3600 + m * 60;
};

export function upNext(items: readonly TimelineItem[], eventDate: string, now: { date: string; seconds: number }): UpNext {
  const last = items.length - 1;
  if (now.date < eventDate) return { kind: "before", item: items[0], index: 0 };
  if (now.date > eventDate) return { kind: "done", item: items[last], index: last };
  const index = items.findIndex((item) => startOf(item) > now.seconds);
  if (index === -1) return { kind: "done", item: items[last], index: last };
  return { kind: "soon", item: items[index], index, seconds: startOf(items[index]) - now.seconds };
}

/** "12:01" under an hour, "1 h 05" from an hour. */
export function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60),
    sec = s % 60;
  return h > 0 ? `${h} h ${String(m).padStart(2, "0")}` : `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}
