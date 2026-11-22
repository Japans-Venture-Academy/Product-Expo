import { describe, expect, it } from "vitest";

import { rankQuiz, rankStartups, scoreGuesses, type QuizEntrant } from "@/lib/scoring";

const answers = { a: 0, b: 1, c: 2 };

function entrant(id: string, picks: Record<string, number>, lastAt: string, createdAt = "2026-11-22T04:00:00Z"): QuizEntrant {
  return {
    attendeeId: id,
    name: id.toUpperCase(),
    createdAt,
    guesses: Object.entries(picks).map(([startupId, optionIndex]) => ({ startupId, optionIndex, updatedAt: lastAt })),
  };
}

describe("scoreGuesses", () => {
  it("gives 1 point per correct answer and 0 for wrong or missing ones", () => {
    expect(scoreGuesses([], answers)).toBe(0);
    expect(scoreGuesses([{ startupId: "a", optionIndex: 0 }], answers)).toBe(1);
    expect(
      scoreGuesses(
        [
          { startupId: "a", optionIndex: 0 },
          { startupId: "b", optionIndex: 0 },
          { startupId: "c", optionIndex: 2 },
        ],
        answers,
      ),
    ).toBe(2);
  });

  it("ignores guesses for unknown startups", () => {
    expect(scoreGuesses([{ startupId: "zzz", optionIndex: 0 }], answers)).toBe(0);
  });
});

describe("rankQuiz", () => {
  it("orders by score, then earliest last answer, then earliest registration", () => {
    const ranking = rankQuiz(
      [
        entrant("slow", { a: 0, b: 1 }, "2026-11-22T05:10:00Z"),
        entrant("best", { a: 0, b: 1, c: 2 }, "2026-11-22T05:30:00Z"),
        entrant("fast", { a: 0, b: 1 }, "2026-11-22T05:05:00Z"),
        entrant("late-reg", { a: 0, b: 1 }, "2026-11-22T05:05:00Z", "2026-11-22T04:30:00Z"),
        entrant("none", {}, ""),
      ],
      answers,
    );
    expect(ranking.map((r) => [r.attendeeId, r.score, r.rank])).toEqual([
      ["best", 3, 1],
      ["fast", 2, 2],
      ["late-reg", 2, 3],
      ["slow", 2, 4],
      ["none", 0, 5],
    ]);
  });

  it("uses the latest of an entrant's guess times as their finish time", () => {
    const changedLate: QuizEntrant = {
      attendeeId: "x",
      name: "X",
      createdAt: "2026-11-22T04:00:00Z",
      guesses: [
        { startupId: "a", optionIndex: 0, updatedAt: "2026-11-22T05:00:00Z" },
        { startupId: "b", optionIndex: 1, updatedAt: "2026-11-22T05:20:00Z" },
      ],
    };
    const steady = entrant("y", { a: 0, b: 1 }, "2026-11-22T05:10:00Z");
    expect(rankQuiz([changedLate, steady], answers).map((r) => r.attendeeId)).toEqual(["y", "x"]);
  });
});

describe("rankStartups", () => {
  it("includes every startup, most yen first, ties by investor count then list order", () => {
    const ranking = rankStartups(
      ["a", "b", "c", "d"],
      [
        { startupId: "b", total: 500, investorCount: 2 },
        { startupId: "c", total: 500, investorCount: 5 },
        { startupId: "a", total: 100, investorCount: 1 },
      ],
    );
    expect(ranking.map((r) => r.startupId)).toEqual(["c", "b", "a", "d"]);
    expect(ranking[3]).toEqual({ startupId: "d", total: 0, investorCount: 0 });
  });
});
