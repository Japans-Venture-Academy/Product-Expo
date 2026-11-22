import { describe, expect, it } from "vitest";

import type { Internship } from "@/content/internships";
import { GENERAL_STARTERS, STARTERS_BY_ROLE, STARTERS_BY_SECTOR } from "@/content/starters";
import { pickStarters, recommendInternship, topSectors } from "@/lib/matching";

const internships: Internship[] = [
  { id: "one", company: "One", role: "r", sectors: ["AI", "Healthtech"], description: "" },
  { id: "two", company: "Two", role: "r", sectors: ["Fintech"], description: "" },
  { id: "three", company: "Three", role: "r", sectors: ["AI", "Fintech", "SaaS"], description: "" },
];

describe("recommendInternship", () => {
  it("picks the internship with the most sector overlap", () => {
    expect(recommendInternship(["AI", "Fintech"], internships)?.id).toBe("three");
    expect(recommendInternship(["Healthtech"], internships)?.id).toBe("one");
  });

  it("breaks ties by list order", () => {
    expect(recommendInternship(["AI"], internships)?.id).toBe("one");
  });

  it("returns null when nothing overlaps", () => {
    expect(recommendInternship(["Climate"], internships)).toBeNull();
  });
});

describe("topSectors / pickStarters", () => {
  const members = [
    { sectors: ["AI", "Climate"], role: "student" as const },
    { sectors: ["AI"], role: "student" as const },
    { sectors: ["Climate", "Fintech"], role: "investor" as const },
    { sectors: ["Fintech"], role: "founder" as const },
    { sectors: ["Fintech"], role: "student" as const },
  ];

  it("ranks sectors by how many members share them", () => {
    expect(topSectors(members, 2)).toEqual(["Fintech", "AI"]);
  });

  it("picks starters for the top sectors, the main role, plus a general one", () => {
    expect(pickStarters(members)).toEqual([
      STARTERS_BY_SECTOR.Fintech[0],
      STARTERS_BY_SECTOR.AI[0],
      STARTERS_BY_ROLE.student[0],
      GENERAL_STARTERS[0],
    ]);
  });

  it("still returns a general starter for an empty group", () => {
    expect(pickStarters([])).toEqual([GENERAL_STARTERS[0]]);
  });
});
