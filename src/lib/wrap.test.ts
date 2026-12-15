import { describe, expect, it } from "vitest";

import type { StampProgress } from "./stamps";
import { computeWrap, investorPersona, percentBelow, stampSummary, topPick, topShare, type WrapInput } from "./wrap";

const ranking = [
  { id: "commumate", name: "CommuMate" },
  { id: "aeruba", name: "Aeruba" },
  { id: "folio", name: "Folio" },
  { id: "weare", name: "WEARÉ" },
];

function input(over: Partial<WrapInput> = {}): WrapInput {
  return {
    me: "me",
    allocations: new Map<string, Record<string, number>>([
      ["me", { commumate: 800_000, aeruba: 200_000 }],
      ["a", { commumate: 250_000, aeruba: 250_000, folio: 250_000, weare: 250_000 }],
      ["b", { aeruba: 500_000, folio: 500_000 }],
      ["c", { commumate: 600_000, weare: 400_000 }],
    ]),
    ranking,
    screenedAt: new Map([
      ["me", 10],
      ["a", 20],
      ["b", 30],
      ["c", 5],
    ]),
    joinedAt: new Map([
      ["me", 1],
      ["a", 2],
      ["b", 3],
      ["c", 4],
    ]),
    asked: new Map(),
    ...over,
  };
}

describe("helpers", () => {
  it("percentBelow counts strictly lower values", () => {
    expect(percentBelow(5, [1, 5, 9, 2])).toBe(50);
    expect(percentBelow(5, [])).toBeNull();
  });
  it("topShare and topPick", () => {
    expect(topShare({ commumate: 750_000, aeruba: 250_000 })).toBe(0.75);
    expect(topShare({})).toBe(0);
    // tie: the startup ranked higher in the room wins
    expect(topPick({ weare: 500_000, aeruba: 500_000 }, ranking)).toBe("aeruba");
    expect(topPick({}, ranking)).toBeNull();
  });
});

describe("computeWrap", () => {
  it("builds facts about me, compared with the room", () => {
    const facts = computeWrap(input());
    expect(facts.map((f) => f.id)).toEqual(["decisive", "winner", "crowd", "speed", "early"]);
    expect(facts[0]).toMatchObject({ big: "100%" }); // 80% beats 25%, 50%, 60%
    expect(facts[0].line).toContain("80% of your fund into CommuMate");
    expect(facts[1]).toMatchObject({ big: "CommuMate" });
    expect(facts[1].line).toContain("75% of the room"); // me, a, c backed CommuMate
    expect(facts[2]).toMatchObject({ big: "75%" }); // me, c, and a (an even split goes to the higher-ranked startup)
    expect(facts[3]).toMatchObject({ big: "67%" }); // faster than a and b
    expect(facts[4]).toMatchObject({ big: "100%" });
  });

  it("calls a spread portfolio balanced, and a last-place top pick contrarian", () => {
    const facts = computeWrap(
      input({
        me: "a",
        allocations: new Map<string, Record<string, number>>([
          ["a", { weare: 400_000, folio: 300_000, aeruba: 300_000 }],
          ["x", { commumate: 1_000_000 }],
          ["y", { commumate: 900_000, aeruba: 100_000 }],
        ]),
      }),
    );
    expect(facts.find((f) => f.id === "balanced")).toMatchObject({ big: "100%" });
    expect(facts.find((f) => f.id === "contrarian")).toMatchObject({ big: "WEARÉ" });
    expect(facts.some((f) => f.id === "winner")).toBe(false);
  });

  it("skips what didn't happen: no investing, slow screening, late joining, no questions", () => {
    const facts = computeWrap(input({ me: "b", allocations: new Map(), asked: new Map() }));
    expect(facts).toEqual([]);
  });

  it("counts questions", () => {
    const facts = computeWrap(input({ asked: new Map([["me", 2]]) }));
    expect(facts.find((f) => f.id === "asked")).toMatchObject({ big: "2" });
    expect(facts.find((f) => f.id === "asked")?.line).toContain("Only 25% of the room");
  });

  it("never mentions another attendee's id", () => {
    const text = JSON.stringify(computeWrap(input({ asked: new Map([["me", 1]]) })));
    for (const id of ["\"a\"", "\"b\"", "\"c\""]) expect(text).not.toContain(id);
  });
});

describe("investor type", () => {
  it("is a Sniper with 70% or more in one startup", () => {
    expect(investorPersona({ commumate: 800_000, aeruba: 200_000 }, ranking)).toMatchObject({ id: "sniper", title: "The Sniper" });
    expect(investorPersona({ commumate: 800_000, aeruba: 200_000 }, ranking)?.line).toContain("80% of your fund on CommuMate");
  });
  it("is an Index Fund across 3+ startups with no bet above 40%", () => {
    expect(investorPersona({ commumate: 250_000, aeruba: 250_000, folio: 250_000, weare: 250_000 }, ranking)).toMatchObject({ id: "index" });
  });
  it("is a Strategist otherwise, naming the hedges", () => {
    const p = investorPersona({ folio: 600_000, weare: 400_000 }, ranking);
    expect(p).toMatchObject({ id: "strategist", line: "A big bet on Folio, a hedge on WEARÉ." });
  });
  it("adds the reason picked most (ties: the first in the list), and nothing without investing", () => {
    expect(investorPersona({ folio: 1_000_000 }, ranking, ["market", "team", "market"])?.trait).toBe("You chase big markets.");
    expect(investorPersona({ folio: 1_000_000 }, ranking, ["impact", "team"])?.trait).toBe("You back people.");
    expect(investorPersona({ folio: 1_000_000 }, ranking)?.trait).toBeNull();
    expect(investorPersona({}, ranking)).toBeNull();
  });
});

describe("stamps in Wrapped", () => {
  const all: StampProgress = { screened: 10, screeningTotal: 10, recallBonus: 200_000, perfectRounds: 1, asked: 1, invested: true, screeningCorrect: 7 };
  const some: StampProgress = { screened: 3, screeningTotal: 10, recallBonus: 50_000, perfectRounds: 0, asked: 0, invested: true, screeningCorrect: null };
  const sharpOnly: StampProgress = { ...some, screened: 10, screeningCorrect: 10 };
  it("lists my stamps and the share of the room with the full badge", () => {
    expect(stampSummary(all, [all, some, some, some])).toEqual({
      earned: ["joined", "screener", "diligence", "perfect", "asked", "invested"],
      fullPct: 25,
    });
    expect(stampSummary(some, [all, some])).toEqual({ earned: ["joined", "diligence", "invested"], fullPct: 50 });
    expect(stampSummary(some, []).fullPct).toBe(0);
  });
  it("lists Sharp Eye (10/10 in Deal Screening) as a bonus: it never counts toward the full badge", () => {
    expect(stampSummary(sharpOnly, [all, sharpOnly])).toEqual({
      earned: ["joined", "screener", "diligence", "invested", "sharpeye"],
      fullPct: 50,
    });
    const allAndSharp = { ...all, screeningCorrect: 10 };
    expect(stampSummary(allAndSharp, [allAndSharp]).earned).toContain("sharpeye");
    expect(stampSummary(allAndSharp, [allAndSharp, all]).fullPct).toBe(100);
  });
});
