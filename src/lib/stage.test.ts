import { describe, expect, it } from "vitest";

import { clock, revealOrder, stageMode } from "@/lib/stage";

const base = { current_pitch: null, recall_round: null, recall_closed: [], investing_open: false, investing_revealed: false };

describe("stageMode", () => {
  it("follows the run of show", () => {
    expect(stageMode(base, 0)).toEqual({ kind: "join" });
    expect(stageMode({ ...base, current_pitch: "aurora" }, 0)).toEqual({ kind: "pitch", startupId: "aurora" });
    expect(stageMode({ ...base, current_pitch: "aurora", recall_round: "aurora" }, 0)).toEqual({ kind: "recall-open", startupId: "aurora" });
    // Results stay up until the next pitch is set.
    expect(stageMode({ ...base, current_pitch: "aurora", recall_closed: ["aurora"] }, 0)).toEqual({
      kind: "recall-results",
      startupId: "aurora",
    });
    expect(stageMode({ ...base, current_pitch: "kumo", recall_closed: ["aurora"] }, 0)).toEqual({ kind: "pitch", startupId: "kumo" });
    expect(stageMode({ ...base, current_pitch: null, recall_closed: ["aurora", "kumo"] }, 0)).toEqual({
      kind: "recall-results",
      startupId: "kumo",
    });
    expect(stageMode({ ...base, recall_closed: ["aurora"], investing_open: true }, 3)).toEqual({ kind: "investing" });
    expect(stageMode({ ...base, recall_closed: ["aurora"] }, 3)).toEqual({ kind: "investing-closed" });
    expect(stageMode({ ...base, investing_revealed: true }, 3)).toEqual({ kind: "reveal" });
  });
});

describe("revealOrder", () => {
  it("lists every startup from the lowest total to the highest (the Audience Award last)", () => {
    const order = revealOrder(
      ["a", "b", "c", "d"],
      [
        { startupId: "b", total: 500, investorCount: 2 },
        { startupId: "c", total: 900, investorCount: 3 },
        { startupId: "a", total: 100, investorCount: 1 },
      ],
    );
    expect(order.map((r) => [r.startupId, r.total])).toEqual([
      ["d", 0],
      ["a", 100],
      ["b", 500],
      ["c", 900],
    ]);
  });
});

describe("clock", () => {
  it("formats m:ss and never goes below zero", () => {
    expect(clock(600)).toBe("10:00");
    expect(clock(65.2)).toBe("1:06");
    expect(clock(9)).toBe("0:09");
    expect(clock(-3)).toBe("0:00");
  });
});
