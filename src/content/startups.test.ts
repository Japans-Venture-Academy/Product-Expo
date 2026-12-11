import { describe, expect, it } from "vitest";

import { NUMBER_ANSWERS, RECALL_ANSWERS, SCREENING_ANSWERS } from "@/content/answers.server";
import { BRIEFS } from "@/content/briefs.server";
import { RECALL_QUESTIONS, SCREENING_IDS, STARTUPS } from "@/content/startups";
import { BRIEF_FIELDS } from "@/lib/brief";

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

  it("gives every startup a \"Guess the number\" question with 3 options and an answer (2026-12-11)", () => {
    for (const startup of STARTUPS) {
      expect(startup.number.id).toBe(`${startup.id}-n`);
      expect(startup.number.lens.length).toBeGreaterThan(0);
      expect(startup.number.options).toHaveLength(3);
    }
    expect(Object.keys(NUMBER_ANSWERS).sort()).toEqual(STARTUPS.map((s) => s.number.id).sort());
    for (const index of Object.values(NUMBER_ANSWERS)) expect([0, 1, 2]).toContain(index);
  });

  it("has 2 screening questions per startup, all answered, no id shared with a recall question", () => {
    expect(SCREENING_IDS).toHaveLength(STARTUPS.length * 2);
    expect(new Set(SCREENING_IDS).size).toBe(SCREENING_IDS.length);
    expect(Object.keys(SCREENING_ANSWERS).sort()).toEqual([...SCREENING_IDS].sort());
    for (const q of RECALL_QUESTIONS) expect(SCREENING_IDS).not.toContain(q.id);
  });
});

describe("BRIEFS", () => {
  it("has all 7 lines for every startup", () => {
    expect(Object.keys(BRIEFS).sort()).toEqual(STARTUPS.map((s) => s.id).sort());
    for (const brief of Object.values(BRIEFS)) {
      for (const field of BRIEF_FIELDS) expect(brief[field.key].trim().length).toBeGreaterThan(0);
    }
  });
});
