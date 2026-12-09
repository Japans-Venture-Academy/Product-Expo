"use server";

import { RECALL_QUESTIONS } from "@/content/startups";
import { findAttendee, getEventState, guarded } from "@/lib/attendee.server";
import { closedRecallKey, myRecallResults } from "@/lib/recall.server";
import { serviceClient } from "@/lib/supabase/server";
import { fail, ok, type ActionResult } from "@/lib/types";

// Recall rounds (F3). Answers can be changed until the admin closes the round.
export async function submitRecallAnswer(token: string, questionId: string, optionIndex: number): Promise<ActionResult> {
  return guarded(async () => {
    const me = await findAttendee(token);
    if (!me) return fail("UNKNOWN_ATTENDEE");
    const question = RECALL_QUESTIONS.find((q) => q.id === questionId);
    if (!question || ![0, 1, 2].includes(optionIndex)) return fail("INVALID_INPUT");

    const state = await getEventState();
    if (state.recall_round !== question.startupId) return fail("RECALL_CLOSED");
    // A founder can't earn bonus capital on their own pitch.
    if (me.startup_id === question.startupId) return fail("OWN_ROUND");

    // updated_at is set by a database trigger (leaderboard tie-break).
    const { error } = await serviceClient()
      .from("recall_answers")
      .upsert({ attendee_id: me.id, question_id: questionId, option_index: optionIndex });
    if (error) throw error;
    return ok(null);
  });
}

export type RecallRoundResult = {
  startupId: string;
  score: number;
  bonus: number;
  myAnswers: Record<string, number>;
  correct: Record<string, number>;
};

export type MyRecall = {
  ownStartupId: string | null;
  // The round open right now, with only my own picks (no correct answers).
  openRound: { startupId: string; myAnswers: Record<string, number> } | null;
  // Closed rounds, in the order they were closed.
  rounds: RecallRoundResult[];
  totalBonus: number;
};

// Correct answers are only included for rounds that are already closed; for
// the open round this returns nothing but my own picks.
export async function getMyRecallResults(token: string): Promise<ActionResult<MyRecall>> {
  return guarded(async () => {
    const me = await findAttendee(token);
    if (!me) return fail("UNKNOWN_ATTENDEE");
    const state = await getEventState();
    const { mine, results } = await myRecallResults(me.id, state.recall_closed);
    const key = closedRecallKey(state.recall_closed);

    const picks = (startupId: string) =>
      Object.fromEntries(RECALL_QUESTIONS.filter((q) => q.startupId === startupId && mine[q.id] !== undefined).map((q) => [q.id, mine[q.id]]));

    return ok({
      ownStartupId: me.startup_id,
      openRound: state.recall_round ? { startupId: state.recall_round, myAnswers: picks(state.recall_round) } : null,
      rounds: results.map((r) => ({
        ...r,
        myAnswers: picks(r.startupId),
        correct: Object.fromEntries(RECALL_QUESTIONS.filter((q) => q.startupId === r.startupId).map((q) => [q.id, key[q.id]])),
      })),
      totalBonus: results.reduce((sum, r) => sum + r.bonus, 0),
    });
  });
}
