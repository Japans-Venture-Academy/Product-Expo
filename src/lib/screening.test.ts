import { describe, expect, it } from "vitest";

import { SCREENING_IDS } from "@/content/startups";
import { INVEST_STEP, SCREENING_BONUS } from "@/lib/constants";
import { screeningBonus, screeningResult } from "@/lib/screening";
import { earnedStamps, type StampProgress } from "@/lib/stamps";

describe("Deal Screening bonus (2026-12-11)", () => {
  it("pays by tier: 8/8 +¥200k, 6–7 +¥100k, 4–5 +¥50k, below 4 nothing", () => {
    expect([8, 7, 6, 5, 4, 3, 0].map(screeningBonus)).toEqual([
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
      bonus: 50_000,
    });
    expect(screeningResult({ a: 1, b: 2 }, key)).toEqual({ correct: 1, total: 4, bonus: 0 });
    expect(screeningResult({}, key)).toMatchObject({ correct: 0 });
  });
});

describe("Sharp Eye bonus stamp", () => {
  const base: StampProgress = {
    screened: 8,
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
