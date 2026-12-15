// Deal Screening bonus (approved 2026-12-11): extra capital for right
// screening answers, plus the Sharp Eye bonus stamp for all of them.
// Pure: the server passes the answer key in (screening.server.ts), and only
// once Deal Screening is closed, so a phone only ever learns how many it got
// right, never which (those wait for quiz_revealed).
//
// Founders don't screen their own startup (2026-12-14): its two questions
// leave their card, so a founder has 8 questions, not 10, and every rule
// below (Screener stamp, Sharp Eye, bonus tiers) counts out of those 8.

import { SCREENING_IDS, STARTUPS } from "@/content/startups";

import { SCREENING_BONUS } from "./constants";

export type ScreeningResult = {
  correct: number; // right answers
  total: number; // screening questions on my card (10, or 8 for a founder)
  bonus: number; // yen added to the personal budget
};

/** The screening question ids of one startup: its description pick and its number. */
export function screeningIdsOf(startupId: string): readonly string[] {
  const s = STARTUPS.find((x) => x.id === startupId);
  return s ? [s.id, s.number.id] : [];
}

/** The screening questions this attendee may answer: all of them but their own startup's. */
export function screeningIdsFor(ownStartupId: string | null): readonly string[] {
  if (!ownStartupId) return SCREENING_IDS;
  const own = new Set(screeningIdsOf(ownStartupId));
  return SCREENING_IDS.filter((id) => !own.has(id));
}

// The tiers are written for 10 questions; for a shorter card they keep their
// share (8/8 = all, 7/8 ≥ 8/10, 4/8 ≥ 5/10).
export function screeningBonus(correct: number, total: number = SCREENING_IDS.length): number {
  return SCREENING_BONUS.find((t) => correct * SCREENING_IDS.length >= t.min * total)?.bonus ?? 0;
}

// Missing answers count as wrong; answers to my own startup's questions don't count.
export function screeningResult(
  mine: Readonly<Record<string, number>>,
  key: Readonly<Record<string, number>>,
  ownStartupId: string | null = null,
): ScreeningResult {
  const own = new Set(ownStartupId ? screeningIdsOf(ownStartupId) : []);
  const ids = Object.keys(key).filter((id) => !own.has(id));
  const correct = ids.filter((id) => mine[id] !== undefined && mine[id] === key[id]).length;
  return { correct, total: ids.length, bonus: screeningBonus(correct, ids.length) };
}
