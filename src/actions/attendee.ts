"use server";

import { INTERNSHIPS, type Internship } from "@/content/internships";
import type { Role } from "@/content/starters";
import { STARTUPS } from "@/content/startups";
import { ensureGroup, findAttendee, findCard, findCardQuestionFields, getEventState, guarded, selectAll } from "@/lib/attendee.server";
import { eventCodeMatches } from "@/lib/event-code.server";
import { groupColor } from "@/lib/grouping";
import { pickStarters, rankMatches, recommendInternship } from "@/lib/matching";
import { personalQuestions } from "@/lib/questions";
import { myRecallResults } from "@/lib/recall.server";
import { screeningIdsFor } from "@/lib/screening";
import { myScreening } from "@/lib/screening.server";
import { serviceClient } from "@/lib/supabase/server";
import { fail, ok, type ActionResult } from "@/lib/types";
import { validateRegistration } from "@/lib/validation";

export async function registerAttendee(input: unknown): Promise<ActionResult<{ deviceToken: string }>> {
  return guarded(async () => {
    // F2: only while the admin has registration open, and only with the event
    // code from the name card / stage (compared on the server, case-insensitive).
    const state = await getEventState();
    if (!state.registration_open) return fail("REGISTRATION_CLOSED");
    const code = typeof input === "object" && input !== null ? (input as Record<string, unknown>).eventCode : undefined;
    if (!eventCodeMatches(code)) {
      return fail("INVALID_EVENT_CODE", { eventCode: "Check the code on your name card or on the screen" });
    }

    const valid = validateRegistration(input);
    if (!valid.ok) return fail("INVALID_INPUT", valid.fieldErrors);

    const db = serviceClient();
    // Cap at the event headcount (R6/D18). Two registrations racing at the
    // limit can overshoot by one; that is acceptable for a headcount.
    const max = Number(process.env.MAX_ATTENDEES ?? 200);
    const { count, error: countError } = await db.from("attendees").select("*", { count: "exact", head: true });
    if (countError) throw countError;
    if ((count ?? 0) >= max) return fail("REGISTRATION_FULL");

    const r = valid.value;
    const { data, error } = await db
      .from("attendees")
      .insert({
        name: r.name,
        role: r.role,
        organization: r.organization,
        sectors: r.sectors,
        instagram: r.instagram,
        linkedin: r.linkedin,
        startup_id: r.startupId,
        email: r.email,
        intro: r.intro,
        looking_for: r.lookingFor,
        show_in_matches: r.showInMatches,
      })
      .select("id, device_token, sectors, group_index")
      .single();
    if (error) throw error;

    await ensureGroup(data);
    return ok({ deviceToken: data.device_token });
  });
}

export type Me = {
  name: string;
  role: Role;
  organization: string | null;
  sectors: string[];
  startupName: string | null;
  intro: string | null;
  lookingFor: string[];
  showInMatches: boolean;
  internship: Internship | null;
};

export async function getMe(token: string): Promise<ActionResult<Me>> {
  return guarded(async () => {
    const me = await findAttendee(token);
    if (!me) return fail("UNKNOWN_ATTENDEE");
    return ok({
      name: me.name,
      role: me.role as Role,
      organization: me.organization,
      sectors: me.sectors,
      startupName: STARTUPS.find((s) => s.id === me.startup_id)?.name ?? null,
      intro: me.intro,
      lookingFor: me.looking_for,
      showInMatches: me.show_in_matches,
      internship: recommendInternship(me.sectors, INTERNSHIPS),
    });
  });
}

// My own progress for the dashboard stamps. Counts only, about me only: no
// answers (a screening pick being right is not sent before the reveal) and
// recall results only for rounds that are already closed.
export type MyProgress = {
  screened: number; // Deal Screening questions I've answered (2 per startup)
  screeningTotal: number; // questions on my card: 10, or 8 for a founder (not their own startup)
  recallRounds: number; // closed rounds
  recallBonus: number; // yen earned in closed rounds
  perfectRounds: number; // closed rounds with 3/3
  asked: number; // questions I sent to founders
  invested: boolean;
  /** Right Deal Screening answers once screening is closed (for Sharp Eye), else null. */
  screeningCorrect: number | null;
};

export async function getMyProgress(token: string): Promise<ActionResult<MyProgress>> {
  return guarded(async () => {
    const me = await findAttendee(token);
    if (!me) return fail("UNKNOWN_ATTENDEE");
    const db = serviceClient();
    const state = await getEventState();
    const count = (table: "questions" | "investments") =>
      db
        .from(table)
        .select("attendee_id", { count: "exact", head: true })
        .eq("attendee_id", me.id)
        .then(({ count: n, error }) => {
          if (error) throw error;
          return n ?? 0;
        });
    const mine = screeningIdsFor(me.startup_id);
    const [screened, asked, investments, { results }, screening] = await Promise.all([
      // only questions on my card (a founder's own startup isn't)
      db
        .from("guesses")
        .select("startup_id")
        .eq("attendee_id", me.id)
        .then(({ data, error }) => {
          if (error) throw error;
          return data.filter((g) => mine.includes(g.startup_id)).length;
        }),
      count("questions"),
      count("investments"),
      myRecallResults(me.id, state.recall_closed),
      myScreening(me, state),
    ]);
    return ok({
      screened,
      screeningTotal: mine.length,
      recallRounds: results.length,
      recallBonus: results.reduce((sum, r) => sum + r.bonus, 0),
      perfectRounds: results.filter((r) => r.score === 3).length,
      asked,
      invested: investments > 0,
      screeningCorrect: screening?.correct ?? null,
    });
  });
}

// Only public profile fields: never ids or device tokens (R5/D17).
export type GroupMemberView = {
  name: string;
  role: Role;
  organization: string | null;
  sectors: string[];
  intro: string | null;
  instagram: string | null;
  linkedin: string | null;
  isMe: boolean;
};

export type MyGroup =
  | { revealed: false }
  | { revealed: true; groupIndex: number; colorName: string; colorHex: string; members: GroupMemberView[]; starters: string[] };

export async function getMyGroup(token: string): Promise<ActionResult<MyGroup>> {
  return guarded<MyGroup>(async () => {
    const me = await findAttendee(token);
    if (!me) return fail("UNKNOWN_ATTENDEE");
    const state = await getEventState();
    if (!state.groups_revealed) return ok({ revealed: false });

    const groupIndex = await ensureGroup(me);
    if (groupIndex === null) return ok({ revealed: false });

    const { data, error } = await serviceClient()
      .from("attendees")
      .select("id, name, role, organization, sectors, intro, instagram, linkedin")
      .eq("group_index", groupIndex)
      .order("name");
    if (error) throw error;

    const members = data.map((m) => ({
      name: m.name,
      role: m.role as Role,
      organization: m.organization,
      sectors: m.sectors,
      intro: m.intro,
      instagram: m.instagram,
      linkedin: m.linkedin,
      isMe: m.id === me.id,
    }));
    const color = groupColor(groupIndex);
    return ok({
      revealed: true,
      groupIndex,
      colorName: color.name,
      colorHex: color.hex,
      members,
      starters: pickStarters(members),
    });
  });
}

// "Meet your match" on the dashboard's Crew tab: everyone who opted in, most in common
// first. Public profile fields only: never email, ids or device tokens.
// See and be seen (2026-12-14): someone who is hidden gets only how many
// people are listed, never who.
export type MatchView = {
  name: string;
  role: Role;
  organization: string | null;
  sectors: string[];
  sharedSectors: string[];
  lookingFor: string[];
  sharedGoals: string[];
  intro: string | null;
  instagram: string | null;
  linkedin: string | null;
};

export type Matches = { visible: true; matches: MatchView[] } | { visible: false; listed: number };

export async function getMatches(token: string): Promise<ActionResult<Matches>> {
  return guarded(async () => {
    const me = await findAttendee(token);
    if (!me) return fail("UNKNOWN_ATTENDEE");
    const db = serviceClient();
    if (!me.show_in_matches) {
      const { count, error } = await db.from("attendees").select("*", { count: "exact", head: true }).eq("show_in_matches", true);
      if (error) throw error;
      return ok<Matches>({ visible: false, listed: count ?? 0 });
    }
    const rows = await selectAll((from, to) =>
      db
        .from("attendees")
        .select("id, name, role, organization, sectors, looking_for, intro, instagram, linkedin")
        .eq("show_in_matches", true)
        .neq("id", me.id)
        .order("name")
        .order("id")
        .range(from, to),
    );
    const others = rows.map((r) => ({
      name: r.name,
      role: r.role as Role,
      organization: r.organization,
      sectors: r.sectors,
      lookingFor: r.looking_for,
      intro: r.intro,
      instagram: r.instagram,
      linkedin: r.linkedin,
    }));
    // The score only orders the list; it isn't sent to the phone.
    const matches: MatchView[] = rankMatches({ sectors: me.sectors, lookingFor: me.looking_for }, others).map((m) => ({
      name: m.name,
      role: m.role,
      organization: m.organization,
      sectors: m.sectors,
      sharedSectors: m.sharedSectors,
      lookingFor: m.lookingFor,
      sharedGoals: m.sharedGoals,
      intro: m.intro,
      instagram: m.instagram,
      linkedin: m.linkedin,
    }));
    return ok<Matches>({ visible: true, matches });
  });
}

export async function setShowInMatches(token: string, show: unknown): Promise<ActionResult> {
  return guarded(async () => {
    const me = await findAttendee(token);
    if (!me) return fail("UNKNOWN_ATTENDEE");
    if (typeof show !== "boolean") return fail("INVALID_INPUT");
    const { error } = await serviceClient().from("attendees").update({ show_in_matches: show }).eq("id", me.id);
    if (error) throw error;
    return ok(null);
  });
}

// QR contact card. The owner's phone asks for its card id to draw the QR code;
// the id is public on purpose (it is not the device token) and only opens the
// card below.
export type MyCard = { cardId: string; hasLinks: boolean };

export async function getMyCard(token: string): Promise<ActionResult<MyCard>> {
  return guarded(async () => {
    const me = await findAttendee(token);
    if (!me) return fail("UNKNOWN_ATTENDEE");
    return ok({ cardId: me.card_id, hasLinks: !!(me.instagram || me.linkedin) });
  });
}

// What someone sees after scanning a QR card. No token needed: the scanner may
// not be registered. Public profile fields only: never email, ids or tokens.
export type CardView = {
  name: string;
  role: Role;
  organization: string | null;
  startupName: string | null;
  intro: string | null;
  instagram: string | null;
  linkedin: string | null;
};

export async function getCard(cardId: string): Promise<ActionResult<CardView>> {
  return guarded(async () => {
    const card = await findCard(cardId);
    if (!card) return fail("CARD_NOT_FOUND");
    return ok({
      name: card.name,
      role: card.role as Role,
      organization: card.organization,
      startupName: STARTUPS.find((s) => s.id === card.startup_id)?.name ?? null,
      intro: card.intro,
      instagram: card.instagram,
      linkedin: card.linkedin,
    });
  });
}

// Conversation questions for the person behind a QR card, built from their
// profile (startup, intro, a shared interest, goals, school or company, role).
// Only for registered attendees: the questions hint at interests and goals,
// which the public card itself doesn't show. Returns only the question text.
export type CardQuestions = { questions: string[]; isMe: boolean };

export async function getCardQuestions(token: string, cardId: string): Promise<ActionResult<CardQuestions>> {
  return guarded(async () => {
    const me = await findAttendee(token);
    if (!me) return fail("UNKNOWN_ATTENDEE");
    const them = await findCardQuestionFields(cardId);
    if (!them) return fail("CARD_NOT_FOUND");
    const isMe = them.id === me.id;
    const shared = isMe ? [] : them.sectors.filter((s) => me.sectors.includes(s));
    const questions = personalQuestions(
      {
        seed: them.card_id,
        role: them.role as Role,
        organization: them.organization,
        startupName: STARTUPS.find((s) => s.id === them.startup_id)?.name ?? null,
        intro: them.intro,
        sectors: them.sectors,
        lookingFor: them.looking_for,
      },
      shared,
    );
    return ok({ questions, isMe });
  });
}
