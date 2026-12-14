// Deal Screening bonus (approved 2026-12-11): extra capital for right
// screening answers, plus the Sharp Eye bonus stamp for all of them.
// Pure: the server passes the answer key in (screening.server.ts), and only
// once Deal Screening is closed, so a phone only ever learns how many it got
// right, never which (those wait for quiz_revealed).

import { SCREENING_BONUS } from "./constants";

export type ScreeningResult = {
  correct: number; // right answers
  total: number; // screening questions (10)
  bonus: number; // yen added to the personal budget
};

export function screeningBonus(correct: number): number {
  return SCREENING_BONUS.find((t) => correct >= t.min)?.bonus ?? 0;
}

// Missing answers count as wrong.
export function screeningResult(
  mine: Readonly<Record<string, number>>,
  key: Readonly<Record<string, number>>,
): ScreeningResult {
  const ids = Object.keys(key);
  const correct = ids.filter((id) => mine[id] !== undefined && mine[id] === key[id]).length;
  return { correct, total: ids.length, bonus: screeningBonus(correct) };
}
