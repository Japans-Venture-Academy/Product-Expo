import { describe, expect, it } from "vitest";

import { ARCHETYPE_IDS, ARCHETYPES, INTERNSHIP_BOARD_URL, STATEMENTS } from "@/content/interntype";

import { internTypeScores, isArchetypeId, NEUTRAL, scoreInternType } from "./interntype";

const all = (answer: number) => STATEMENTS.map(() => answer);

describe("intern-type content", () => {
  it("has 10 statements, each pointing at known types", () => {
    expect(STATEMENTS).toHaveLength(10);
    for (const s of STATEMENTS) {
      expect(s.agree.length).toBeGreaterThan(0);
      expect(s.disagree.length).toBeGreaterThan(0);
      expect([...s.agree, ...s.disagree].every(isArchetypeId)).toBe(true);
    }
  });
  it("describes every type with a match and 3 people", () => {
    for (const id of ARCHETYPE_IDS) {
      expect(ARCHETYPES[id].id).toBe(id);
      expect(ARCHETYPES[id].company).toHaveLength(3);
      expect(ARCHETYPES[id].match.company).not.toBe("");
    }
  });
  it("links to the JVA Internship Board over https, with no copied click ids", () => {
    const url = new URL(INTERNSHIP_BOARD_URL);
    expect(url.protocol).toBe("https:");
    expect(url.hostname).toBe("jvainternshipboard.com");
    expect(url.pathname).toBe("/jobs");
    expect(url.searchParams.has("fbclid")).toBe(false);
  });
});

describe("scoreInternType", () => {
  it("gives (4 - answer) to the agree side and (answer - 4) to the disagree side", () => {
    const answers = [1, ...all(NEUTRAL).slice(1)];
    expect(internTypeScores(answers)).toMatchObject({ catalyst: 3, builder: 3, hustler: 3, architect: 0 });
    const disagree = [6, ...all(NEUTRAL).slice(1)];
    expect(internTypeScores(disagree)).toMatchObject({ architect: 2, strategist: 2, explorer: 2, catalyst: 0 });
  });
  it("ignores answers outside 1-7", () => {
    expect(Object.values(internTypeScores([0, 8, 2.5, Number.NaN])).every((v) => v === 0)).toBe(true);
  });
  it("breaks ties towards the type listed last (like the original quiz)", () => {
    expect(scoreInternType(all(NEUTRAL))).toBe("strategist");
    expect(scoreInternType(all(1))).toBe("hustler"); // catalyst and hustler tie on 15
  });
  it("strongly disagreeing with everything makes an Architect", () => {
    expect(scoreInternType(all(7))).toBe("architect");
  });
  it("every type can come out", () => {
    for (const id of ARCHETYPE_IDS) {
      const answers = STATEMENTS.map((s) => (s.agree.includes(id) ? 1 : s.disagree.includes(id) ? 7 : NEUTRAL));
      expect(scoreInternType(answers)).toBe(id);
    }
  });
  it("recognises stored type ids", () => {
    expect(isArchetypeId("glue")).toBe(true);
    expect(isArchetypeId("ENTP")).toBe(false);
    expect(isArchetypeId(null)).toBe(false);
  });
});
