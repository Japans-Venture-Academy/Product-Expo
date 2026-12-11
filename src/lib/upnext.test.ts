import { describe, expect, it } from "vitest";

import { TIMELINE } from "@/content/timeline";

import { cueIndex, flightLive, flightProgress, formatCountdown, upNext, upNextLive, venueClock } from "./upnext";

const DAY = "2026-12-15";
const at = (hhmm: string, date = DAY) => {
  const [h, m] = hhmm.split(":").map(Number);
  return { date, seconds: h * 3600 + m * 60 };
};

describe("upNext", () => {
  it("shows the first item before event day", () => {
    expect(upNext(TIMELINE, DAY, at("20:00", "2026-12-14"))).toMatchObject({ kind: "before", index: 0 });
  });
  it("counts down to the next item on the day", () => {
    expect(upNext(TIMELINE, DAY, at("19:03"))).toEqual({ kind: "soon", item: TIMELINE[2], index: 2, seconds: 12 * 60 });
  });
  it("an item that has just started is no longer next", () => {
    expect(upNext(TIMELINE, DAY, at("19:15"))).toMatchObject({ kind: "soon", index: 3 });
  });
  it("is done after the last item starts, and on later days", () => {
    expect(upNext(TIMELINE, DAY, at("20:50"))).toMatchObject({ kind: "done", index: TIMELINE.length - 1 });
    expect(upNext(TIMELINE, DAY, at("10:00", "2026-12-16"))).toMatchObject({ kind: "done" });
  });
});

describe("venueClock", () => {
  it("reads the date and time in the venue's time zone", () => {
    // 10:30 UTC = 19:30 in Tokyo
    expect(venueClock(new Date("2026-12-15T10:30:05Z"), "Asia/Tokyo")).toEqual({ date: DAY, seconds: 19 * 3600 + 30 * 60 + 5 });
    // 16:00 UTC on the 14th is already the 15th in Tokyo
    expect(venueClock(new Date("2026-12-14T16:00:00Z"), "Asia/Tokyo").date).toBe(DAY);
  });
});

describe("formatCountdown", () => {
  it("uses mm:ss under an hour and h mm above", () => {
    expect(formatCountdown(721)).toBe("12:01");
    expect(formatCountdown(3900)).toBe("1 h 05");
    expect(formatCountdown(-5)).toBe("00:00");
  });
});

describe("flightProgress (the /timeline rocket)", () => {
  it("waits on the pad before the event, with a countdown on the day", () => {
    expect(flightProgress(TIMELINE, DAY, at("20:00", "2026-12-14"))).toEqual({ kind: "before", seconds: null });
    expect(flightProgress(TIMELINE, DAY, at("18:30"))).toEqual({ kind: "before", seconds: 15 * 60 });
  });
  it("flies between the item that has started and the next one", () => {
    // 19:15 → 20:00 is pitches; 19:30 is a third of the way
    expect(flightProgress(TIMELINE, DAY, at("19:30"))).toEqual({ kind: "live", index: 2, fraction: 1 / 3 });
    expect(flightProgress(TIMELINE, DAY, at("18:45"))).toEqual({ kind: "live", index: 0, fraction: 0 });
  });
  it("stays on the last item once it starts, and is done on later days", () => {
    expect(flightProgress(TIMELINE, DAY, at("21:30"))).toEqual({ kind: "live", index: TIMELINE.length - 1, fraction: 0 });
    expect(flightProgress(TIMELINE, DAY, at("10:00", "2026-12-16"))).toEqual({ kind: "done" });
  });
});

describe("the organizers' timeline (event_state.timeline_now)", () => {
  it("has every Host remote cue, once, in the order of the evening", () => {
    const cues = ["doors", "opening", "pitches", "invest", "networking", "results"] as const;
    const at = cues.map((c) => cueIndex(TIMELINE, c));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(new Set(TIMELINE.map((i) => i.cue)).size).toBe(TIMELINE.length);
  });
  it("not started: the first item, with a countdown only on event day before doors", () => {
    expect(upNextLive(TIMELINE, null, DAY, at("18:00"))).toEqual({ kind: "soon", item: TIMELINE[0], index: 0, seconds: 45 * 60 });
    expect(upNextLive(TIMELINE, null, DAY, at("19:30"))).toMatchObject({ kind: "before", index: 0 });
    expect(upNextLive(TIMELINE, null, DAY, at("12:00", "2026-12-14"))).toMatchObject({ kind: "before", index: 0 });
  });
  it("follows the organizers, not the clock, once started", () => {
    // running late: 20:30 by the clock, still pitching
    expect(upNextLive(TIMELINE, 2, DAY, at("20:30"))).toEqual({ kind: "now", item: TIMELINE[2], index: 2, next: TIMELINE[3] });
    expect(upNextLive(TIMELINE, TIMELINE.length - 1, DAY, at("20:55"))).toMatchObject({ kind: "now", next: null });
    expect(upNextLive(TIMELINE, TIMELINE.length, DAY, at("21:30"))).toMatchObject({ kind: "done" });
  });
  it("puts the rocket on the dot of the item happening now", () => {
    expect(flightLive(TIMELINE, null, DAY, at("18:40"))).toEqual({ kind: "before", seconds: 5 * 60 });
    expect(flightLive(TIMELINE, null, "2026-12-15", at("10:00", "2026-12-14"))).toEqual({ kind: "before", seconds: null });
    expect(flightLive(TIMELINE, 3, DAY, at("19:00"))).toEqual({ kind: "live", index: 3, fraction: 0 });
    expect(flightLive(TIMELINE, TIMELINE.length, DAY, at("21:00"))).toEqual({ kind: "done" });
  });
});
