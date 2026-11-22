import { describe, expect, it } from "vitest";

import { STARTUPS } from "@/content/startups";

describe("STARTUPS", () => {
  it("has 5 startups with unique ids and 3 quiz options each", () => {
    expect(STARTUPS).toHaveLength(5);
    expect(new Set(STARTUPS.map((s) => s.id)).size).toBe(STARTUPS.length);
    for (const startup of STARTUPS) {
      expect(startup.quizOptions).toHaveLength(3);
    }
  });
});
