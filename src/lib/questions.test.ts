import { describe, expect, it } from "vitest";

import {
  GENERAL_QUESTIONS,
  GOAL_QUESTIONS,
  INTRO_QUESTIONS,
  ROLE_QUESTIONS,
  SECTOR_QUESTIONS,
  SHARED_SECTOR_QUESTIONS,
  STARTUP_QUESTIONS,
} from "@/content/questions";
import { MAX_QUESTIONS, personalQuestions, type QuestionSubject } from "@/lib/questions";

const base: QuestionSubject = {
  seed: "a1b2c3d4e5f6",
  role: "student",
  organization: null,
  startupName: null,
  intro: null,
  sectors: [],
  lookingFor: [],
};

const filled = (templates: readonly string[], key: string, value: string) => templates.map((t) => t.replaceAll(`{${key}}`, value));

describe("personalQuestions", () => {
  it("always gives between 3 and 5 questions, with no repeats", () => {
    const bare = personalQuestions(base);
    expect(bare.length).toBeGreaterThanOrEqual(3);

    const full = personalQuestions(
      {
        ...base,
        role: "founder",
        organization: "Keio University",
        startupName: "Acme",
        intro: "I build robots",
        sectors: ["AI", "Climate", "Hardware"],
        lookingFor: ["cofounder", "hire"],
      },
      ["AI"],
    );
    expect(full).toHaveLength(MAX_QUESTIONS);
    expect(new Set(full).size).toBe(full.length);
  });

  it("puts the most personal questions first: startup, intro, then a shared interest", () => {
    const q = personalQuestions({ ...base, role: "founder", startupName: "Acme", intro: "Hi", sectors: ["Fintech", "AI"] }, ["AI"]);
    expect(filled(STARTUP_QUESTIONS, "startup", "Acme")).toContain(q[0]);
    expect(INTRO_QUESTIONS).toContain(q[1]);
    expect(filled(SHARED_SECTOR_QUESTIONS, "sector", "AI")).toContain(q[2]);
  });

  it("uses their goals and their other interests", () => {
    const q = personalQuestions({ ...base, sectors: ["Fintech", "AI"], lookingFor: ["cofounder"] }, ["AI"]);
    expect(q.some((x) => GOAL_QUESTIONS.cofounder.includes(x))).toBe(true);
    // AI is covered by the shared question, so the sector question is about Fintech.
    expect(q.some((x) => SECTOR_QUESTIONS.Fintech.includes(x))).toBe(true);
  });

  it("only uses a shared interest the person really has", () => {
    const q = personalQuestions({ ...base, sectors: ["Fintech"] }, ["AI"]);
    expect(q.some((x) => x.includes("AI"))).toBe(false);
  });

  it("fills in their school or company", () => {
    const q = personalQuestions({ ...base, organization: "Waseda" });
    expect(q.some((x) => x.includes("Waseda"))).toBe(true);
    expect(q.every((x) => !/\{\w+\}/.test(x))).toBe(true);
  });

  it("falls back to role and general questions", () => {
    const q = personalQuestions({ ...base, role: "investor" });
    expect(ROLE_QUESTIONS.investor).toContain(q[0]);
    expect(q.slice(1).every((x) => GENERAL_QUESTIONS.includes(x))).toBe(true);
  });

  it("ignores unknown sectors and goals", () => {
    expect(() => personalQuestions({ ...base, sectors: ["Nope"], lookingFor: ["nothing"] }, ["Nope"])).not.toThrow();
  });

  it("is the same every time for the same person", () => {
    const person = { ...base, sectors: ["AI", "SaaS", "Edtech"], lookingFor: ["internship", "startups"] };
    expect(personalQuestions(person)).toEqual(personalQuestions(person));
  });

  it("gives people with the same profile different questions", () => {
    const person = { ...base, intro: "Hello", organization: "Todai", sectors: ["AI", "SaaS", "Edtech", "Climate"], lookingFor: ["internship", "startups", "explore"] };
    const sets = new Set(
      ["000000000001", "000000000002", "000000000003", "000000000004", "000000000005", "000000000006"].map((seed) =>
        personalQuestions({ ...person, seed }).join("|"),
      ),
    );
    expect(sets.size).toBeGreaterThan(1);
  });
});
