"use server";

import { SCREENING_ANSWERS } from "@/content/answers.server";
import { RECALL_QUESTIONS, SCREENING_IDS } from "@/content/startups";
import { findAttendee, getEventState, guarded, selectAll } from "@/lib/attendee.server";
import { closedRecallKey } from "@/lib/recall.server";
import { screeningIdsFor } from "@/lib/screening";
import { rankQuiz, scoreGuesses } from "@/lib/scoring";
import { serviceClient } from "@/lib/supabase/server";
import { fail, ok, type ActionResult } from "@/lib/types";

export type MyGuesses = {
  picks: Record<string, number>;
  /** A founder's own startup: not on their card (2026-12-14). */
  ownStartupId: string | null;
};

export async function getMyGuesses(token: string): Promise<ActionResult<MyGuesses>> {
  return guarded(async () => {
    const me = await findAttendee(token);
    if (!me) return fail("UNKNOWN_ATTENDEE");
    const { data, error } = await serviceClient()
      .from("guesses")
      .select("startup_id, option_index")
      .eq("attendee_id", me.id);
    if (error) throw error;
    const card = screeningIdsFor(me.startup_id);
    return ok({
      picks: Object.fromEntries(data.filter((g) => card.includes(g.startup_id)).map((g) => [g.startup_id, g.option_index])),
      ownStartupId: me.startup_id,
    });
  });
}

// questionId is a Deal Screening question id (SCREENING_IDS): a startup id for
// its description pick, or its "Guess the number" id ("aeruba-n"). The guesses
// table keeps it in its startup_id column.
export async function submitGuess(token: string, questionId: string, optionIndex: number): Promise<ActionResult> {
  return guarded(async () => {
    const me = await findAttendee(token);
    if (!me) return fail("UNKNOWN_ATTENDEE");
    if (!SCREENING_IDS.includes(questionId) || ![0, 1, 2].includes(optionIndex)) {
      return fail("INVALID_INPUT");
    }
    // A founder knows their own startup's answers (2026-12-14).
    if (!screeningIdsFor(me.startup_id).includes(questionId)) return fail("OWN_SCREENING");
    const state = await getEventState();
    if (!state.guessing_open) return fail("GUESSING_CLOSED");

    // updated_at is set by a database trigger, not here (quiz tie-break).
    const { error } = await serviceClient()
      .from("guesses")
      .upsert({ attendee_id: me.id, startup_id: questionId, option_index: optionIndex });
    if (error) throw error;
    return ok(null);
  });
}

export type QuizResults =
  | { revealed: false }
  | {
      revealed: true;
      answers: Record<string, number>;
      myGuesses: Record<string, number>;
      // Total = Deal Screening (2 per startup: the description and the number)
      // + recall (1 per question of a closed round). maxScore = 10 + 15 = 25,
      // or 8 + 12 = 20 for a founder (never their own startup).
      myScore: number;
      myScreeningScore: number;
      myRecallScore: number;
      /** questions on my card: 10, or 8 for a founder (not their own startup) */
      screeningMax: number;
      /** recall questions I could answer: 15, or 12 for a founder (not their own round) */
      recallMax: number;
      maxScore: number;
      myRank: number | null;
      entrants: number;
      leaderboard: { rank: number; name: string; score: number; isMe: boolean }[];
    };

const LEADERBOARD_SIZE = 10;

// Before the reveal this returns nothing but `revealed: false`, so the correct
// answers cannot leak through the network response.
export async function getQuizResults(token: string): Promise<ActionResult<QuizResults>> {
  return guarded<QuizResults>(async () => {
    const me = await findAttendee(token);
    if (!me) return fail("UNKNOWN_ATTENDEE");
    const state = await getEventState();
    if (!state.quiz_revealed) return ok({ revealed: false });

    const db = serviceClient();
    const [attendees, guesses, recallAnswers] = await Promise.all([
      selectAll((from, to) => db.from("attendees").select("id, name, created_at, startup_id").order("id").range(from, to)),
      selectAll((from, to) =>
        db
          .from("guesses")
          .select("attendee_id, startup_id, option_index, updated_at")
          .order("attendee_id")
          .order("startup_id")
          .range(from, to),
      ),
      selectAll((from, to) =>
        db
          .from("recall_answers")
          .select("attendee_id, question_id, option_index, updated_at")
          .order("attendee_id")
          .order("question_id")
          .range(from, to),
      ),
    ]);

    // Recall answers of closed rounds count like guesses: their question id
    // is the key, and the key only covers closed rounds (F3), so answers to a
    // round that is still open neither score nor move the tie-break.
    const recallKey = closedRecallKey(state.recall_closed);
    const key: Record<string, number> = { ...SCREENING_ANSWERS, ...recallKey };
    const byAttendee = new Map<string, { startupId: string; optionIndex: number; updatedAt: string }[]>();
    const add = (attendeeId: string, itemId: string, optionIndex: number, updatedAt: string) => {
      const list = byAttendee.get(attendeeId) ?? [];
      list.push({ startupId: itemId, optionIndex, updatedAt });
      byAttendee.set(attendeeId, list);
    };
    // A founder's answers about their own startup don't count (2026-12-14).
    const cardOf = new Map(attendees.map((a) => [a.id, screeningIdsFor(a.startup_id)]));
    for (const g of guesses) if (cardOf.get(g.attendee_id)?.includes(g.startup_id)) add(g.attendee_id, g.startup_id, g.option_index, g.updated_at);
    for (const a of recallAnswers) if (a.question_id in recallKey) add(a.attendee_id, a.question_id, a.option_index, a.updated_at);
    // Only people who answered at least once are ranked.
    const ranking = rankQuiz(
      attendees
        .filter((a) => byAttendee.has(a.id))
        .map((a) => ({ attendeeId: a.id, name: a.name, createdAt: a.created_at, guesses: byAttendee.get(a.id)! })),
      key,
    );

    const mine = byAttendee.get(me.id) ?? [];
    const myScreening = mine.filter((g) => g.startupId in SCREENING_ANSWERS);
    const screeningMax = screeningIdsFor(me.startup_id).length;
    const recallMax = RECALL_QUESTIONS.filter((q) => q.startupId !== me.startup_id).length;
    return ok({
      revealed: true,
      answers: { ...SCREENING_ANSWERS },
      myGuesses: Object.fromEntries(myScreening.map((g) => [g.startupId, g.optionIndex])),
      myScore: scoreGuesses(mine, key),
      myScreeningScore: scoreGuesses(myScreening, SCREENING_ANSWERS),
      myRecallScore: scoreGuesses(mine, recallKey),
      screeningMax,
      recallMax,
      maxScore: screeningMax + recallMax,
      myRank: ranking.find((r) => r.attendeeId === me.id)?.rank ?? null,
      entrants: ranking.length,
      leaderboard: ranking.slice(0, LEADERBOARD_SIZE).map((r) => ({
        rank: r.rank,
        name: r.name,
        score: r.score,
        isMe: r.attendeeId === me.id,
      })),
    });
  });
}
