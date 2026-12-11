// "Up next" on the dashboard and the rocket on /timeline: where the evening
// is. On the night the organizers move it (event_state.timeline_now, set by
// the admin's Host remote): `upNextLive` / `flightLive`. The clock versions
// (`upNext` / `flightProgress`) count down before it starts and drive the
// `/timeline?at=19:30` rehearsal preview. Pure, so it's unit-tested.

import type { TimelineItem } from "@/content/timeline";

export type UpNext =
  /** before event day: show the first item and the date */
  | { kind: "before"; item: TimelineItem; index: number }
  /** event day: the next item and the seconds until it starts */
  | { kind: "soon"; item: TimelineItem; index: number; seconds: number }
  /** the organizers' timeline: item `index` is happening now */
  | { kind: "now"; item: TimelineItem; index: number; next: TimelineItem | null }
  /** after the last item has started */
  | { kind: "done"; item: TimelineItem; index: number };

/** event_state.timeline_now: null before the event starts, items.length once it is over. */
export type TimelineNow = number | null;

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

/** The dashboard card from the organizers' timeline; before it starts, a countdown on event day. */
export function upNextLive(
  items: readonly TimelineItem[],
  at: TimelineNow,
  eventDate: string,
  clock: { date: string; seconds: number },
): UpNext {
  const last = items.length - 1;
  if (at === null) {
    const first = startOf(items[0]);
    return clock.date === eventDate && clock.seconds < first
      ? { kind: "soon", item: items[0], index: 0, seconds: first - clock.seconds }
      : { kind: "before", item: items[0], index: 0 };
  }
  if (at > last) return { kind: "done", item: items[last], index: last };
  return { kind: "now", item: items[at], index: at, next: items[at + 1] ?? null };
}

/** Where the rocket on /timeline is. */
export type Flight =
  /** still on the pad; `seconds` until the first item on event day, null on earlier days */
  | { kind: "before"; seconds: number | null }
  /** item `index` has started; `fraction` (0–1) of the way to the next item's start */
  | { kind: "live"; index: number; fraction: number }
  /** a later day: the evening is over */
  | { kind: "done" };

export function flightProgress(items: readonly TimelineItem[], eventDate: string, now: { date: string; seconds: number }): Flight {
  if (now.date < eventDate) return { kind: "before", seconds: null };
  if (now.date > eventDate) return { kind: "done" };
  const first = startOf(items[0]);
  if (now.seconds < first) return { kind: "before", seconds: first - now.seconds };
  let index = 0;
  while (index + 1 < items.length && startOf(items[index + 1]) <= now.seconds) index++;
  if (index === items.length - 1) return { kind: "live", index, fraction: 0 };
  const from = startOf(items[index]),
    to = startOf(items[index + 1]);
  return { kind: "live", index, fraction: (now.seconds - from) / (to - from) };
}

/** The rocket from the organizers' timeline: on the dot of the item happening now. */
export function flightLive(
  items: readonly TimelineItem[],
  at: TimelineNow,
  eventDate: string,
  clock: { date: string; seconds: number },
): Flight {
  if (at === null) {
    const first = startOf(items[0]);
    return { kind: "before", seconds: clock.date === eventDate && clock.seconds < first ? first - clock.seconds : null };
  }
  if (at >= items.length) return { kind: "done" };
  return { kind: "live", index: at, fraction: 0 };
}

/** The index of the item with this cue (-1 if none). */
export const cueIndex = (items: readonly TimelineItem[], cue: TimelineItem["cue"]) => items.findIndex((i) => i.cue === cue);

/** "12:01" under an hour, "1 h 05" from an hour. */
export function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60),
    sec = s % 60;
  return h > 0 ? `${h} h ${String(m).padStart(2, "0")}` : `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}
