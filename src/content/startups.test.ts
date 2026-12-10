import { describe, expect, it } from "vitest";

import { RECALL_ANSWERS } from "@/content/answers.server";
import { RECALL_QUESTIONS, STARTUPS } from "@/content/startups";

describe("STARTUPS", () => {
  it("has 4 startups with unique ids and 3 quiz options each", () => {
    expect(STARTUPS).toHaveLength(4);
    expect(new Set(STARTUPS.map((s) => s.id)).size).toBe(STARTUPS.length);
    for (const startup of STARTUPS) {
      expect(startup.quizOptions).toHaveLength(3);
    }
  });

  it("gives every startup a hex color, a tag, a hook and exactly 3 facts", () => {
    for (const startup of STARTUPS) {
      expect(startup.color).toMatch(/^#[0-9a-f]{6}$/i);
      expect(startup.tag.length).toBeGreaterThan(0);
      expect(startup.hook.length).toBeGreaterThan(0);
      expect(startup.facts).toHaveLength(3);
    }
  });

  it("has exactly 3 recall questions per startup, 3 options each, unique ids, all answered", () => {
    for (const startup of STARTUPS) {
      expect(startup.recall).toHaveLength(3);
      for (const q of startup.recall) expect(q.options).toHaveLength(3);
    }
    const ids = RECALL_QUESTIONS.map((q) => q.id);
    expect(new Set(ids).size).toBe(STARTUPS.length * 3);
    expect(Object.keys(RECALL_ANSWERS).sort()).toEqual([...ids].sort());
    for (const index of Object.values(RECALL_ANSWERS)) expect([0, 1, 2]).toContain(index);
  });
});
