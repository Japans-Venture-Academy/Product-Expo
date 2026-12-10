import { describe, expect, it } from "vitest";

import { computeWrap, percentBelow, topPick, topShare, type WrapInput } from "./wrap";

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
