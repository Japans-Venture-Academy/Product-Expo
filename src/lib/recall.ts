// Recall rounds (F3): scoring, bonus capital and the personal budget.
// Pure functions: no database, no answers imported. The server actions pass
// the answer key in, and only for rounds that are already closed.

import { BUDGET, RECALL_BONUS } from "./constants";

export type RoundQuestions = { startupId: string; questionIds: readonly string[] };

export type RoundResult = {
  startupId: string;
  score: number; // correct answers, 0–3
  bonus: number; // yen added to the personal budget
};

export function roundBonus(score: number): number {
  return RECALL_BONUS[Math.max(0, Math.min(RECALL_BONUS.length - 1, score))];
}

// One result per closed round, in the order the rounds were closed. Missing
// answers count as wrong; rounds that aren't closed are ignored.
export function recallResults(
  rounds: readonly RoundQuestions[],
  closed: readonly string[],
  mine: Readonly<Record<string, number>>,
  key: Readonly<Record<string, number>>,
): RoundResult[] {
  return closed.flatMap((startupId) => {
    const round = rounds.find((r) => r.startupId === startupId);
    if (!round) return [];
    const score = round.questionIds.filter((id) => mine[id] !== undefined && mine[id] === key[id]).length;
    return [{ startupId, score, bonus: roundBonus(score) }];
  });
}

/** ¥1M + the Deal Screening bonus (screening.ts) + the bonus of every closed round. */
export function personalBudget(results: readonly RoundResult[], screeningBonus = 0): number {
  return BUDGET + screeningBonus + results.reduce((sum, r) => sum + r.bonus, 0);
}
