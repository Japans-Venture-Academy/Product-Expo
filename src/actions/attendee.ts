"use server";

import { INTERNSHIPS, type Internship } from "@/content/internships";
import type { Role } from "@/content/starters";
import { STARTUPS } from "@/content/startups";
import { ensureGroup, findAttendee, getEventState, guarded, selectAll } from "@/lib/attendee.server";
import { groupColor } from "@/lib/grouping";
import { pickStarters, rankMatches, recommendInternship } from "@/lib/matching";
import { personalQuestions } from "@/lib/questions";
import { serviceClient } from "@/lib/supabase/server";
import { fail, ok, type ActionResult } from "@/lib/types";
import { validateRegistration } from "@/lib/validation";

export async function registerAttendee(input: unknown): Promise<ActionResult<{ deviceToken: string }>> {
  return guarded(async () => {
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
  // Public code behind this attendee's networking QR (/meet?code=<code>). Not a
  // secret: it only lets other attendees view the profile.
  meetCode: string;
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
      meetCode: me.meet_code,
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
  | {
      revealed: true;
      groupIndex: number;
      colorName: string;
      colorHex: string;
      members: GroupMemberView[];
      starters: string[];
      // Your own QR code, shown on the group page for scanning each other.
      myMeetCode: string;
    };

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
      myMeetCode: me.meet_code,
    });
  });
}

// "Meet your match" on the home page: everyone who opted in, most in common
// first. Public profile fields only: never email, ids or device tokens.
export type MatchView = {
  name: string;
  role: Role;
  organization: string | null;
  sectors: string[];
  sharedSectors: string[];
  lookingFor: string[];
  intro: string | null;
  instagram: string | null;
  linkedin: string | null;
};

export type Matches = { visible: boolean; matches: MatchView[] };

export async function getMatches(token: string): Promise<ActionResult<Matches>> {
  return guarded(async () => {
    const me = await findAttendee(token);
    if (!me) return fail("UNKNOWN_ATTENDEE");
    const db = serviceClient();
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
      intro: m.intro,
      instagram: m.instagram,
      linkedin: m.linkedin,
    }));
    return ok({ visible: me.show_in_matches, matches });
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

// The /meet page: what you see after scanning someone's QR code. Only
// registered attendees can look people up (the scanner's token is checked),
// and only public profile fields come back: never email, ids or device tokens.
export type MeetProfile = {
  name: string;
  role: Role;
  organization: string | null;
  startupName: string | null;
  intro: string | null;
  sectors: string[];
  lookingFor: string[];
  instagram: string | null;
  linkedin: string | null;
  sharedSectors: string[];
  sharedGoals: string[];
  questions: string[];
  isMe: boolean;
};

const MEET_CODE = /^[0-9a-f]{12}$/;

export async function getMeetProfile(token: string, code: unknown): Promise<ActionResult<MeetProfile>> {
  return guarded(async () => {
    const me = await findAttendee(token);
    if (!me) return fail("UNKNOWN_ATTENDEE");
    const meetCode = typeof code === "string" ? code.trim().toLowerCase() : "";
    if (!MEET_CODE.test(meetCode)) return fail("UNKNOWN_PROFILE");

    const { data: them, error } = await serviceClient()
      .from("attendees")
      .select("id, name, role, organization, startup_id, intro, sectors, looking_for, instagram, linkedin, meet_code")
      .eq("meet_code", meetCode)
      .maybeSingle();
    if (error) throw error;
    if (!them) return fail("UNKNOWN_PROFILE");

    const isMe = them.id === me.id;
    const sharedSectors = isMe ? [] : them.sectors.filter((s) => me.sectors.includes(s));
    const sharedGoals = isMe ? [] : them.looking_for.filter((g) => me.looking_for.includes(g));
    const startupName = STARTUPS.find((s) => s.id === them.startup_id)?.name ?? null;
    return ok({
      name: them.name,
      role: them.role as Role,
      organization: them.organization,
      startupName,
      intro: them.intro,
      sectors: them.sectors,
      lookingFor: them.looking_for,
      instagram: them.instagram,
      linkedin: them.linkedin,
      sharedSectors,
      sharedGoals,
      questions: personalQuestions(
        {
          seed: them.meet_code,
          role: them.role as Role,
          organization: them.organization,
          startupName,
          intro: them.intro,
          sectors: them.sectors,
          lookingFor: them.looking_for,
        },
        sharedSectors,
      ),
      isMe,
    });
  });
}
