"use server";

import { ANSWERS } from "@/content/answers.server";
import { STARTUPS } from "@/content/startups";
import { findAttendee, getEventState, guarded, selectAll } from "@/lib/attendee.server";
import { rankQuiz, scoreGuesses } from "@/lib/scoring";
import { serviceClient } from "@/lib/supabase/server";
import { fail, ok, type ActionResult } from "@/lib/types";

export async function getMyGuesses(token: string): Promise<ActionResult<Record<string, number>>> {
  return guarded(async () => {
    const me = await findAttendee(token);
    if (!me) return fail("UNKNOWN_ATTENDEE");
    const { data, error } = await serviceClient()
      .from("guesses")
      .select("startup_id, option_index")
      .eq("attendee_id", me.id);
    if (error) throw error;
    return ok(Object.fromEntries(data.map((g) => [g.startup_id, g.option_index])));
  });
}

export async function submitGuess(token: string, startupId: string, optionIndex: number): Promise<ActionResult> {
  return guarded(async () => {
    const me = await findAttendee(token);
    if (!me) return fail("UNKNOWN_ATTENDEE");
    if (!STARTUPS.some((s) => s.id === startupId) || ![0, 1, 2].includes(optionIndex)) {
      return fail("INVALID_INPUT");
    }
    const state = await getEventState();
    if (!state.guessing_open) return fail("GUESSING_CLOSED");

    // updated_at is set by a database trigger, not here (quiz tie-break).
    const { error } = await serviceClient()
      .from("guesses")
      .upsert({ attendee_id: me.id, startup_id: startupId, option_index: optionIndex });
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
      myScore: number;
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
    const [attendees, guesses] = await Promise.all([
      selectAll((from, to) => db.from("attendees").select("id, name, created_at").order("id").range(from, to)),
      selectAll((from, to) =>
        db
          .from("guesses")
          .select("attendee_id, startup_id, option_index, updated_at")
          .order("attendee_id")
          .order("startup_id")
          .range(from, to),
      ),
    ]);

    const byAttendee = new Map<string, { startupId: string; optionIndex: number; updatedAt: string }[]>();
    for (const g of guesses) {
      const list = byAttendee.get(g.attendee_id) ?? [];
      list.push({ startupId: g.startup_id, optionIndex: g.option_index, updatedAt: g.updated_at });
      byAttendee.set(g.attendee_id, list);
    }
    // Only people who answered at least once are ranked.
    const ranking = rankQuiz(
      attendees
        .filter((a) => byAttendee.has(a.id))
        .map((a) => ({ attendeeId: a.id, name: a.name, createdAt: a.created_at, guesses: byAttendee.get(a.id)! })),
      ANSWERS,
    );

    const mine = byAttendee.get(me.id) ?? [];
    return ok({
      revealed: true,
      answers: { ...ANSWERS },
      myGuesses: Object.fromEntries(mine.map((g) => [g.startupId, g.optionIndex])),
      myScore: scoreGuesses(mine, ANSWERS),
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
