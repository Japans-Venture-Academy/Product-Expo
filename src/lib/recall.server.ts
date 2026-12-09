import "server-only";

import { RECALL_ANSWERS } from "@/content/answers.server";
import { RECALL_QUESTIONS, STARTUPS } from "@/content/startups";

import { recallResults, type RoundQuestions, type RoundResult } from "./recall";
import { serviceClient } from "./supabase/server";

// Server helpers for recall rounds (F3), shared by the recall, invest and
// guess actions.

export const ROUNDS: readonly RoundQuestions[] = STARTUPS.map((s) => ({
  startupId: s.id,
  questionIds: s.recall.map((q) => q.id),
}));

// The part of RECALL_ANSWERS that may leave the server: closed rounds only.
// Never pass RECALL_ANSWERS itself to a response.
export function closedRecallKey(closed: readonly string[]): Record<string, number> {
  return Object.fromEntries(
    RECALL_QUESTIONS.filter((q) => closed.includes(q.startupId)).map((q) => [q.id, RECALL_ANSWERS[q.id]]),
  );
}

export async function myRecallAnswers(attendeeId: string): Promise<Record<string, number>> {
  const { data, error } = await serviceClient()
    .from("recall_answers")
    .select("question_id, option_index")
    .eq("attendee_id", attendeeId);
  if (error) throw error;
  return Object.fromEntries(data.map((a) => [a.question_id, a.option_index]));
}

// My score and bonus per closed round.
export async function myRecallResults(
  attendeeId: string,
  closed: readonly string[],
): Promise<{ mine: Record<string, number>; results: RoundResult[] }> {
  const mine = await myRecallAnswers(attendeeId);
  return { mine, results: recallResults(ROUNDS, closed, mine, closedRecallKey(closed)) };
}
