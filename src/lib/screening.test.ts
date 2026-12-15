import { describe, expect, it } from "vitest";

import { SCREENING_IDS } from "@/content/startups";
import { INVEST_STEP, SCREENING_BONUS } from "@/lib/constants";
import { screeningBonus, screeningIdsFor, screeningResult } from "@/lib/screening";
import { earnedStamps, type StampProgress } from "@/lib/stamps";

describe("Deal Screening bonus (2026-12-11)", () => {
  it("pays by tier: 10/10 +¥200k, 8–9 +¥100k, 5–7 +¥50k, below 5 nothing", () => {
    expect([10, 9, 8, 7, 5, 4, 0].map((n) => screeningBonus(n))).toEqual([
      200_000, 100_000, 100_000, 50_000, 50_000, 0, 0,
    ]);
  });

  it("tops out at every screening question, and keeps budgets in Term Sheet steps", () => {
    expect(SCREENING_BONUS[0].min).toBe(SCREENING_IDS.length);
    for (const t of SCREENING_BONUS) expect(t.bonus % INVEST_STEP).toBe(0);
  });

  it("counts right answers against the key; missing answers are wrong", () => {
    const key = { a: 0, "a-n": 1, b: 2, "b-n": 0 };
    expect(screeningResult({ a: 0, "a-n": 1, b: 2, "b-n": 0 }, key)).toEqual({
      correct: 4,
      total: 4,
      bonus: 200_000, // all of a (short) card
    });
    expect(screeningResult({ a: 1, b: 2 }, key)).toEqual({ correct: 1, total: 4, bonus: 0 });
    expect(screeningResult({}, key)).toMatchObject({ correct: 0 });
  });
});

describe("founders skip their own startup (2026-12-14)", () => {
  it("leaves their own two questions off their card", () => {
    expect(screeningIdsFor(null)).toEqual(SCREENING_IDS);
    expect(screeningIdsFor("aeruba")).toHaveLength(SCREENING_IDS.length - 2);
    expect(screeningIdsFor("aeruba")).not.toContain("aeruba");
    expect(screeningIdsFor("aeruba")).not.toContain("aeruba-n");
  });

  it("scores a founder out of 8 and scales the tiers: 8/8 all, 7/8 the middle, 4/8 the lowest", () => {
    expect([8, 7, 6, 4, 3].map((n) => screeningBonus(n, 8))).toEqual([
      200_000, 100_000, 50_000, 50_000, 0,
    ]);
    const key = Object.fromEntries(SCREENING_IDS.map((id) => [id, 0]));
    // right about everything, own startup included: the own two don't count
    const r = screeningResult(key, key, "aeruba");
    expect(r).toEqual({ correct: 8, total: 8, bonus: 200_000 });
  });

  it("gives a founder the Screener and Sharp Eye stamps for their 8", () => {
    const p: StampProgress = {
      screened: 8,
      screeningTotal: 8,
      recallBonus: 0,
      perfectRounds: 0,
      asked: 0,
      invested: false,
      screeningCorrect: 8,
    };
    expect(earnedStamps(p)).toMatchObject({ screener: true, sharpeye: true });
    expect(earnedStamps({ ...p, screened: 7, screeningCorrect: 7 })).toMatchObject({
      screener: false,
      sharpeye: false,
    });
  });
});

describe("Sharp Eye bonus stamp", () => {
  const base: StampProgress = {
    screened: 10,
    screeningTotal: 10,
    recallBonus: 0,
    perfectRounds: 0,
    asked: 0,
    invested: false,
    screeningCorrect: null,
  };
  it("needs every screening answer right, known only once Deal Screening is closed", () => {
    expect(earnedStamps(base).sharpeye).toBe(false); // still open: not known
    expect(earnedStamps({ ...base, screeningCorrect: SCREENING_IDS.length - 1 }).sharpeye).toBe(
      false,
    );
    expect(earnedStamps({ ...base, screeningCorrect: SCREENING_IDS.length }).sharpeye).toBe(true);
  });
});
