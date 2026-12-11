import { describe, expect, it } from "vitest";

import { isInvestReason, summarizeReasons } from "./reasons";

describe("isInvestReason", () => {
  it("accepts only the five reasons", () => {
    for (const r of ["team", "market", "product", "traction", "impact"]) expect(isInvestReason(r)).toBe(true);
    for (const r of ["Team", "vibes", "", null, undefined, 1]) expect(isInvestReason(r)).toBe(false);
  });
});

describe("summarizeReasons", () => {
  const investments = [
    { attendee_id: "a", startup_id: "x", amount: 500_000 },
    { attendee_id: "a", startup_id: "y", amount: 500_000 },
    { attendee_id: "b", startup_id: "x", amount: 1_000_000 },
    { attendee_id: "c", startup_id: "x", amount: 0 },
  ];

  it("counts reasons per startup, with how many backers answered", () => {
    const reasons = [
      { attendee_id: "a", startup_id: "x", reason: "team" },
      { attendee_id: "b", startup_id: "x", reason: "team" },
      { attendee_id: "a", startup_id: "y", reason: "market" },
    ];
    expect(summarizeReasons(["x", "y", "z"], investments, reasons)).toEqual([
      { startupId: "x", backers: 2, answered: 2, counts: { team: 2, market: 0, product: 0, traction: 0, impact: 0 } },
      { startupId: "y", backers: 1, answered: 1, counts: { team: 0, market: 1, product: 0, traction: 0, impact: 0 } },
      { startupId: "z", backers: 0, answered: 0, counts: { team: 0, market: 0, product: 0, traction: 0, impact: 0 } },
    ]);
  });

  it("drops a reason once its author has no money left in that startup", () => {
    const reasons = [
      { attendee_id: "c", startup_id: "x", reason: "impact" }, // amount 0
      { attendee_id: "d", startup_id: "x", reason: "product" }, // never invested
      { attendee_id: "b", startup_id: "x", reason: "bogus" }, // not a reason
    ];
    const [x] = summarizeReasons(["x"], investments, reasons);
    expect(x.answered).toBe(0);
    expect(Object.values(x.counts).every((n) => n === 0)).toBe(true);
  });
});
