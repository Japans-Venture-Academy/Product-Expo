import { describe, expect, it } from "vitest";

import { BRIEF_FIELDS, briefsAvailable } from "@/lib/brief";

const state = (guessing_open: boolean, investing_open: boolean, investing_revealed: boolean) => ({
  guessing_open,
  investing_open,
  investing_revealed,
});

describe("briefsAvailable", () => {
  it("is on only once guessing is closed and investing is open or revealed", () => {
    expect(briefsAvailable(state(false, true, false))).toBe(true);
    expect(briefsAvailable(state(false, false, true))).toBe(true);
    // Not before investing opens, nor between closing and revealing it.
    expect(briefsAvailable(state(false, false, false))).toBe(false);
    // Never while Deal Screening can still be answered.
    expect(briefsAvailable(state(true, true, false))).toBe(false);
    expect(briefsAvailable(state(true, false, true))).toBe(false);
  });
});

describe("BRIEF_FIELDS", () => {
  it("lists the 7 brief lines once each", () => {
    expect(BRIEF_FIELDS.map((f) => f.label)).toEqual(["Problem", "Solution", "Customer", "Evidence", "Ask", "Next milestone", "Open question"]);
    expect(new Set(BRIEF_FIELDS.map((f) => f.key)).size).toBe(7);
  });
});
