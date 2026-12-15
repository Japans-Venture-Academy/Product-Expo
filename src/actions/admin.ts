"use server";

import { RECALL_ANSWERS } from "@/content/answers.server";
import { STARTUPS } from "@/content/startups";
import { TIMELINE } from "@/content/timeline";
import { endAdminSession, isAdmin, passwordMatches, startAdminSession } from "@/lib/admin-auth";
import { getEventState, guarded, selectAll } from "@/lib/attendee.server";
import { eventCode } from "@/lib/event-code.server";
import { formGroups } from "@/lib/grouping";
import { summarizeReasons, type ReasonSummary } from "@/lib/reasons";
import { serviceClient } from "@/lib/supabase/server";
import { fail, ok, type ActionResult, type ErrorCode, type EventState } from "@/lib/types";

// Every action below checks the admin cookie itself: server actions are public
// POST endpoints, so hiding the /admin UI is not a security boundary.

export async function adminLogin(password: string): Promise<ActionResult> {
  if (!passwordMatches(password)) return fail("UNAUTHORIZED");
  await startAdminSession();
  return ok(null);
}

export async function adminLogout(): Promise<ActionResult> {
  await endAdminSession();
  return ok(null);
}

export type AdminOverview = {
  state: EventState;
  // Whether EVENT_CODE is set (F2). The code itself is shown only on /stage (F5).
  eventCodeSet: boolean;
  attendees: {
    id: string;
    name: string;
    role: string;
    organization: string | null;
    email: string | null;
    startupId: string | null;
    groupIndex: number | null;
    createdAt: string;
  }[];
  questions: { id: number; startupId: string; body: string; starred: boolean; createdAt: string; author: string }[];
  guessers: number;
  investors: number;
  // How many people answered at least one question of the open recall round.
  recallAnswerers: number;
  // One-tap investment reasons per startup: counts only, for the founders.
  reasons: ReasonSummary[];
  // Yen invested so far (2026-12-15): the total and each startup's sum and
  // number of backers, in STARTUPS order. Organizers only: phones still see
  // nothing per startup until the reveal.
  invested: { total: number; byStartup: { startupId: string; amount: number; backers: number }[] };
};

export async function getAdminOverview(): Promise<ActionResult<AdminOverview>> {
  if (!(await isAdmin())) return fail("UNAUTHORIZED");
  return guarded(async () => {
    const db = serviceClient();
    const [state, attendees, questions, guesses, investments, recallAnswers, reasons] = await Promise.all([
      getEventState(),
      selectAll((from, to) =>
        db
          .from("attendees")
          .select("id, name, role, organization, email, startup_id, group_index, created_at")
          .order("created_at", { ascending: false })
          .range(from, to),
      ),
      db
        .from("questions")
        .select("id, startup_id, body, starred, created_at, attendees(name)")
        .order("created_at", { ascending: false })
        .limit(200),
      selectAll((from, to) => db.from("guesses").select("attendee_id").order("attendee_id").range(from, to)),
      selectAll((from, to) =>
        db.from("investments").select("attendee_id, startup_id, amount").order("attendee_id").order("startup_id").range(from, to),
      ),
      selectAll((from, to) =>
        db.from("recall_answers").select("attendee_id, question_id").order("attendee_id").order("question_id").range(from, to),
      ),
      selectAll((from, to) =>
        db.from("investment_reasons").select("attendee_id, startup_id, reason").order("attendee_id").order("startup_id").range(from, to),
      ),
    ]);
    const openRound = STARTUPS.find((s) => s.id === state.recall_round);
    const openQuestionIds = new Set<string>(openRound?.recall.map((q) => q.id) ?? []);
    if (questions.error) throw questions.error;
    return ok({
      state,
      eventCodeSet: eventCode() !== null,
      attendees: attendees.map((a) => ({
        id: a.id,
        name: a.name,
        role: a.role,
        organization: a.organization,
        email: a.email,
        startupId: a.startup_id,
        groupIndex: a.group_index,
        createdAt: a.created_at,
      })),
      questions: questions.data.map((q) => ({
        id: q.id,
        startupId: q.startup_id,
        body: q.body,
        starred: q.starred,
        createdAt: q.created_at,
        author: q.attendees?.name ?? "",
      })),
      guessers: new Set(guesses.map((g) => g.attendee_id)).size,
      investors: new Set(investments.map((i) => i.attendee_id)).size,
      recallAnswerers: new Set(recallAnswers.filter((a) => openQuestionIds.has(a.question_id)).map((a) => a.attendee_id)).size,
      reasons: summarizeReasons(
        STARTUPS.map((s) => s.id),
        investments,
        reasons,
      ),
      invested: {
        total: investments.reduce((sum, i) => sum + i.amount, 0),
        byStartup: STARTUPS.map((s) => {
          const rows = investments.filter((i) => i.startup_id === s.id && i.amount > 0);
          return { startupId: s.id, amount: rows.reduce((sum, i) => sum + i.amount, 0), backers: rows.length };
        }),
      },
    });
  });
}

const PHASE_FLAGS = [
  "registration_open",
  "guessing_open",
  "quiz_revealed",
  "qa_open",
  "investing_open",
  "investing_revealed",
  "groups_revealed",
] as const;
export type PhaseFlag = (typeof PHASE_FLAGS)[number];

export async function setPhase(flag: PhaseFlag, value: boolean): Promise<ActionResult> {
  if (!(await isAdmin())) return fail("UNAUTHORIZED");
  return guarded(async () => {
    if (!PHASE_FLAGS.includes(flag) || typeof value !== "boolean") return fail("INVALID_INPUT");
    // Revealing groups is one-way: hiding them would allow re-forming groups
    // people have already seen (R7/D19). Only a full reset clears it.
    if (flag === "groups_revealed" && !value) return fail("GROUPS_LOCKED");
    const db = serviceClient();
    // Never reveal while the phones can still change their answers: revealing
    // the Deal Screening answers (or the investment ranking) while that part is
    // open would let everyone copy the key (or chase the leader). Each check is
    // one conditional UPDATE, so it can't race the opposite switch.
    const guard = async (patch: Partial<Record<PhaseFlag, boolean>>, mustBeOff: PhaseFlag, code: ErrorCode) => {
      const { data, error } = await db.from("event_state").update(patch).eq("id", 1).eq(mustBeOff, false).select("id");
      if (error) throw error;
      return data.length === 1 ? ok(null) : fail(code);
    };
    if (flag === "quiz_revealed" && value) return guard({ quiz_revealed: true }, "guessing_open", "SCREENING_OPEN");
    if (flag === "investing_revealed" && value) return guard({ investing_revealed: true }, "investing_open", "INVESTING_OPEN");
    // Investing can't open while a recall round or Deal Screening is open
    // (F3, and the screening bonus of 2026-12-11): the budgets would still be
    // changing. One conditional UPDATE, so it can't race open_recall_round(),
    // which checks investing_open under a row lock, or opening Deal Screening.
    // Nor once the results are out (hide them first).
    if (flag === "investing_open" && value) {
      const { data, error } = await db
        .from("event_state")
        .update({ investing_open: true })
        .eq("id", 1)
        .is("recall_round", null)
        .eq("guessing_open", false)
        .eq("investing_revealed", false)
        .select("id");
      if (error) throw error;
      if (data.length === 1) return ok(null);
      const now = await getEventState();
      return fail(now.recall_round ? "RECALL_ROUND_OPEN" : now.guessing_open ? "SCREENING_OPEN" : "RESULTS_OUT");
    }
    // ...and Deal Screening can't open while investing is (the screening bonus
    // would vanish), nor once its answers are out (hide them first).
    if (flag === "guessing_open" && value) {
      const { data, error } = await db
        .from("event_state")
        .update({ guessing_open: true })
        .eq("id", 1)
        .eq("investing_open", false)
        .eq("quiz_revealed", false)
        .select("id");
      if (error) throw error;
      if (data.length === 1) return ok(null);
      return fail((await getEventState()).investing_open ? "INVESTING_OPEN" : "ANSWERS_OUT");
    }
    const patch: Partial<Record<PhaseFlag, boolean>> = { [flag]: value };
    const { error } = await db.from("event_state").update(patch).eq("id", 1);
    if (error) throw error;
    return ok(null);
  });
}

export async function setCurrentPitch(startupId: string | null): Promise<ActionResult> {
  if (!(await isAdmin())) return fail("UNAUTHORIZED");
  return guarded(async () => {
    if (startupId !== null && !STARTUPS.some((s) => s.id === startupId)) return fail("INVALID_INPUT");
    const { error } = await serviceClient().from("event_state").update({ current_pitch: startupId }).eq("id", 1);
    if (error) throw error;
    return ok(null);
  });
}

// Where the evening is on every phone's timeline (event_state.timeline_now):
// the index of a TIMELINE item, null = not started, TIMELINE.length = over.
// The Host remote moves it with the run of show; the admin can also set it.
export async function setTimeline(index: number | null): Promise<ActionResult> {
  if (!(await isAdmin())) return fail("UNAUTHORIZED");
  return guarded(async () => {
    if (index !== null && !(Number.isInteger(index) && index >= 0 && index <= TIMELINE.length)) return fail("INVALID_INPUT");
    const { error } = await serviceClient().from("event_state").update({ timeline_now: index }).eq("id", 1);
    if (error) throw error;
    return ok(null);
  });
}

// Errors raised by open_recall_round() / close_recall_round() → result codes.
const RECALL_SQL_ERRORS: Record<string, ErrorCode> = {
  RECALL_ROUND_OPEN: "RECALL_ROUND_OPEN",
  RECALL_ALREADY_CLOSED: "RECALL_ALREADY_CLOSED",
  INVESTING_OPEN: "INVESTING_OPEN",
  NO_RECALL_ROUND: "NO_RECALL_ROUND",
};

// Open one startup's recall round (F3): only if no round is open, the round
// was never closed (closed is final: its answers are out) and investing is
// closed. Every phone gets an announcement.
export async function openRecallRound(startupId: string): Promise<ActionResult> {
  if (!(await isAdmin())) return fail("UNAUTHORIZED");
  return guarded(async () => {
    const startup = STARTUPS.find((s) => s.id === startupId);
    if (!startup) return fail("INVALID_INPUT");
    const db = serviceClient();
    const { error } = await db.rpc("open_recall_round", { p_startup: startup.id });
    if (error) {
      const code = RECALL_SQL_ERRORS[error.message];
      if (code) return fail(code);
      throw error;
    }
    const { error: announceError } = await db.rpc("announce", { p_text: `Recall round: ${startup.name}, 60 seconds!` });
    if (announceError) throw announceError;
    return ok(null);
  });
}

// Close the open round: its answer key goes into the database (for the public
// stats view) at the same moment the round is marked closed.
export async function closeRecallRound(): Promise<ActionResult> {
  if (!(await isAdmin())) return fail("UNAUTHORIZED");
  return guarded(async () => {
    const state = await getEventState();
    const startup = STARTUPS.find((s) => s.id === state.recall_round);
    if (!startup) return fail("NO_RECALL_ROUND");
    const { error } = await serviceClient().rpc("close_recall_round", {
      p_startup: startup.id,
      p_key: startup.recall.map((q) => ({ question_id: q.id, correct_index: RECALL_ANSWERS[q.id] })),
    });
    if (error) {
      const code = RECALL_SQL_ERRORS[error.message];
      if (code) return fail(code);
      throw error;
    }
    return ok(null);
  });
}

export async function postAnnouncement(text: string): Promise<ActionResult> {
  if (!(await isAdmin())) return fail("UNAUTHORIZED");
  return guarded(async () => {
    const body = typeof text === "string" ? text.trim() : "";
    if (body.length < 1 || body.length > 280) return fail("INVALID_INPUT");
    const { error } = await serviceClient().rpc("announce", { p_text: body });
    if (error) throw error;
    return ok(null);
  });
}

export async function deleteAttendee(attendeeId: string): Promise<ActionResult> {
  if (!(await isAdmin())) return fail("UNAUTHORIZED");
  return guarded(async () => {
    if (typeof attendeeId !== "string") return fail("INVALID_INPUT");
    // Guesses, investments and questions go with it (on delete cascade).
    const { error } = await serviceClient().from("attendees").delete().eq("id", attendeeId);
    if (error) throw error;
    return ok(null);
  });
}

export async function setQuestionStarred(questionId: number, starred: boolean): Promise<ActionResult> {
  if (!(await isAdmin())) return fail("UNAUTHORIZED");
  return guarded(async () => {
    const { error } = await serviceClient().from("questions").update({ starred: !!starred }).eq("id", questionId);
    if (error) throw error;
    return ok(null);
  });
}

// Form interest groups for everyone registered so far. Can be re-run until the
// groups are revealed; assign_groups() refuses afterwards (R7/D19).
export async function formGroupsAction(): Promise<ActionResult<{ groups: number; attendees: number }>> {
  if (!(await isAdmin())) return fail("UNAUTHORIZED");
  return guarded(async () => {
    const state = await getEventState();
    if (state.groups_revealed) return fail("GROUPS_LOCKED");
    const db = serviceClient();
    const members = await selectAll((from, to) => db.from("attendees").select("id, sectors").order("id").range(from, to));
    const assignment = formGroups(members);
    const { error } = await db.rpc("assign_groups", {
      p_assignments: [...assignment].map(([id, group_index]) => ({ id, group_index })),
    });
    if (error) {
      if (error.message === "GROUPS_LOCKED") return fail("GROUPS_LOCKED");
      throw error;
    }
    return ok({ groups: new Set(assignment.values()).size, attendees: members.length });
  });
}

// Guarded reset: the admin must type RESET. Wipes all attendee data and starts
// a new event epoch (used after rehearsals and the load test).
export async function resetEvent(confirmation: string): Promise<ActionResult> {
  if (!(await isAdmin())) return fail("UNAUTHORIZED");
  return guarded(async () => {
    if (confirmation !== "RESET") return fail("INVALID_INPUT");
    const { error } = await serviceClient().rpc("reset_event");
    if (error) throw error;
    return ok(null);
  });
}
