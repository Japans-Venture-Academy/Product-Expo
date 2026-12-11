// The investment brief (approved 2026-12-11, EXPO_CHANGES.md §2 #10): the same
// 7 lines for every startup, read on the Term Sheet. The text itself lives in
// src/content/briefs.server.ts; this file is safe for the browser.

import type { EventState } from "./types";

export type Brief = {
  problem: string;
  solution: string;
  customer: string;
  evidence: string;
  ask: string;
  milestone: string;
  openQuestion: string;
};

// In the order they are shown.
export const BRIEF_FIELDS: readonly { key: keyof Brief; label: string }[] = [
  { key: "problem", label: "Problem" },
  { key: "solution", label: "Solution" },
  { key: "customer", label: "Customer" },
  { key: "evidence", label: "Evidence" },
  { key: "ask", label: "Ask" },
  { key: "milestone", label: "Next milestone" },
  { key: "openQuestion", label: "Open question" },
];

// A brief says what its startup does, which is the Deal Screening answer, and
// holds answers to recall questions. So phones get the briefs only once
// guessing is closed, and only while investing is open or revealed (recall
// rounds can't be open then).
export function briefsAvailable(state: Pick<EventState, "guessing_open" | "investing_open" | "investing_revealed">): boolean {
  return !state.guessing_open && (state.investing_open || state.investing_revealed);
}
