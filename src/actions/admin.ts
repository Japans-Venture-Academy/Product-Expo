"use server";

import { STARTUPS } from "@/content/startups";
import { endAdminSession, isAdmin, passwordMatches, startAdminSession } from "@/lib/admin-auth";
import { getEventState, guarded, selectAll } from "@/lib/attendee.server";
import { formGroups } from "@/lib/grouping";
import { serviceClient } from "@/lib/supabase/server";
import { fail, ok, type ActionResult, type EventState } from "@/lib/types";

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
};

export async function getAdminOverview(): Promise<ActionResult<AdminOverview>> {
  if (!(await isAdmin())) return fail("UNAUTHORIZED");
  return guarded(async () => {
    const db = serviceClient();
    const [state, attendees, questions, guesses, investments] = await Promise.all([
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
      selectAll((from, to) => db.from("investments").select("attendee_id").order("attendee_id").range(from, to)),
    ]);
    if (questions.error) throw questions.error;
    return ok({
      state,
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
    });
  });
}

const PHASE_FLAGS = [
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
    const patch: Partial<Record<PhaseFlag, boolean>> = { [flag]: value };
    const { error } = await serviceClient().from("event_state").update(patch).eq("id", 1);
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
