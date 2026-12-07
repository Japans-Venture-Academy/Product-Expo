"use server";

import { INTERNSHIPS, type Internship } from "@/content/internships";
import type { Role } from "@/content/starters";
import { STARTUPS } from "@/content/startups";
import { ensureGroup, findAttendee, getEventState, guarded } from "@/lib/attendee.server";
import { eventCodeMatches } from "@/lib/event-code.server";
import { groupColor } from "@/lib/grouping";
import { pickStarters, recommendInternship } from "@/lib/matching";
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
      internship: recommendInternship(me.sectors, INTERNSHIPS),
    });
  });
}

// Only public profile fields: never ids or device tokens (R5/D17).
export type GroupMemberView = {
  name: string;
  role: Role;
  organization: string | null;
  sectors: string[];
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
      .select("id, name, role, organization, sectors, instagram, linkedin")
      .eq("group_index", groupIndex)
      .order("name");
    if (error) throw error;

    const members = data.map((m) => ({
      name: m.name,
      role: m.role as Role,
      organization: m.organization,
      sectors: m.sectors,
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
