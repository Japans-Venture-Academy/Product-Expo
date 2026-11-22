import { describe, expect, it } from "vitest";

import { SECTORS } from "@/content/sectors";
import { formGroups, groupColor, groupCount, placeLateMember, type GroupMember } from "@/lib/grouping";

// Small seeded PRNG (mulberry32) so the "better than random" check is repeatable.
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomMembers(n: number, random: () => number): GroupMember[] {
  return Array.from({ length: n }, (_, i) => {
    const count = 1 + Math.floor(random() * 3);
    const sectors = new Set<string>();
    while (sectors.size < count) sectors.add(SECTORS[Math.floor(random() * SECTORS.length)]);
    return { id: `m${i}`, sectors: [...sectors] };
  });
}

// Average number of shared sectors over all pairs inside the same group.
function meanPairOverlap(members: GroupMember[], assignment: Map<string, number>): number {
  let pairs = 0;
  let shared = 0;
  for (let i = 0; i < members.length; i++) {
    for (let j = i + 1; j < members.length; j++) {
      if (assignment.get(members[i].id) !== assignment.get(members[j].id)) continue;
      pairs += 1;
      shared += members[i].sectors.filter((s) => members[j].sectors.includes(s)).length;
    }
  }
  return shared / pairs;
}

function groupSizes(assignment: Map<string, number>, k: number): number[] {
  const sizes = Array<number>(k).fill(0);
  for (const g of assignment.values()) sizes[g] += 1;
  return sizes;
}

describe("groupCount", () => {
  it("is ceil(N / 20)", () => {
    expect([0, 1, 20, 21, 199, 200].map(groupCount)).toEqual([0, 1, 1, 2, 10, 10]);
  });
});

describe("formGroups", () => {
  it.each([1, 7, 20, 21, 59, 137, 200])("places each of %i members exactly once in balanced groups", (n) => {
    const members = randomMembers(n, rng(n));
    const assignment = formGroups(members);
    const k = groupCount(n);

    expect(assignment.size).toBe(n);
    expect(new Set(members.map((m) => m.id))).toEqual(new Set(assignment.keys()));

    const sizes = groupSizes(assignment, k);
    const target = n / k;
    for (const size of sizes) expect(Math.abs(size - target)).toBeLessThanOrEqual(1);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
  });

  it("groups people with more shared sectors than a random balanced assignment", () => {
    const random = rng(42);
    const members = randomMembers(200, random);
    const greedy = meanPairOverlap(members, formGroups(members));

    const k = groupCount(members.length);
    let randomTotal = 0;
    const trials = 20;
    for (let t = 0; t < trials; t++) {
      const shuffled = [...members].sort(() => random() - 0.5);
      const assignment = new Map(shuffled.map((m, i) => [m.id, i % k]));
      randomTotal += meanPairOverlap(members, assignment);
    }
    expect(greedy).toBeGreaterThan((randomTotal / trials) * 1.2);
  });

  it("returns an empty map for no members", () => {
    expect(formGroups([]).size).toBe(0);
  });
});

describe("placeLateMember", () => {
  it("joins a least-full group, preferring the best sector overlap among them", () => {
    const existing = [
      { groupIndex: 0, sectors: ["AI"] },
      { groupIndex: 0, sectors: ["AI"] },
      { groupIndex: 1, sectors: ["Climate"] },
      { groupIndex: 2, sectors: ["AI"] },
    ];
    // Groups 1 and 2 are least full (1 member each); group 2 shares "AI".
    expect(placeLateMember({ id: "late", sectors: ["AI"] }, existing, 3)).toBe(2);
    // Group 0 overlaps most but is fuller, so balance wins.
    expect(placeLateMember({ id: "late", sectors: ["Climate"] }, existing, 3)).toBe(1);
  });

  it("can fill an empty group", () => {
    expect(placeLateMember({ id: "late", sectors: ["AI"] }, [{ groupIndex: 0, sectors: ["AI"] }], 2)).toBe(1);
  });
});

describe("groupColor", () => {
  it("cycles the palette with a round suffix beyond 12 groups", () => {
    expect(groupColor(0).name).toBe("Red");
    expect(groupColor(12).name).toBe("Red 2");
  });
});
