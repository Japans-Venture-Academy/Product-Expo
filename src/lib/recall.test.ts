import { describe, expect, it } from "vitest";

import { BUDGET } from "@/lib/constants";
import { personalBudget, recallResults, roundBonus } from "@/lib/recall";

const rounds = [
  { startupId: "a", questionIds: ["a1", "a2", "a3"] },
  { startupId: "b", questionIds: ["b1", "b2", "b3"] },
];
const key = { a1: 0, a2: 1, a3: 2, b1: 2, b2: 2, b3: 2 };

describe("roundBonus", () => {
  it("pays 0 / 50k / 100k / 200k for 0–3 correct", () => {
    expect([0, 1, 2, 3].map(roundBonus)).toEqual([0, 50_000, 100_000, 200_000]);
  });
});

describe("recallResults", () => {
  it("scores each closed round, missing answers count as wrong", () => {
    const mine = { a1: 0, a2: 1, a3: 0, b1: 2 };
    expect(recallResults(rounds, ["a", "b"], mine, key)).toEqual([
      { startupId: "a", score: 2, bonus: 100_000 },
      { startupId: "b", score: 1, bonus: 50_000 },
    ]);
  });

  it("only counts closed rounds", () => {
    const mine = { a1: 0, a2: 1, a3: 2, b1: 2, b2: 2, b3: 2 };
    expect(recallResults(rounds, ["b"], mine, key)).toEqual([{ startupId: "b", score: 3, bonus: 200_000 }]);
    expect(recallResults(rounds, [], mine, key)).toEqual([]);
  });

  it("ignores unknown rounds", () => {
    expect(recallResults(rounds, ["zzz"], {}, key)).toEqual([]);
  });
});

describe("personalBudget", () => {
  it("is ¥1M plus the bonuses, at most ¥2.2M with 10/10 in Deal Screening and five perfect rounds", () => {
    expect(personalBudget([])).toBe(BUDGET);
    expect(personalBudget([{ startupId: "a", score: 2, bonus: 100_000 }, { startupId: "b", score: 1, bonus: 50_000 }])).toBe(1_150_000);
    const perfect = ["a", "b", "c", "d", "e"].map((startupId) => ({ startupId, score: 3, bonus: roundBonus(3) }));
    expect(personalBudget(perfect)).toBe(2_000_000);
    expect(personalBudget([], 100_000)).toBe(1_100_000);
    expect(personalBudget(perfect, 200_000)).toBe(2_200_000);
  });
});
