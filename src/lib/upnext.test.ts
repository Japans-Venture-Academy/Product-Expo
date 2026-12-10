import { describe, expect, it } from "vitest";

import { TIMELINE } from "@/content/timeline";

import { flightProgress, formatCountdown, upNext, venueClock } from "./upnext";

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
