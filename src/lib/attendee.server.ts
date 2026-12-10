import "server-only";

import { groupCount, placeLateMember } from "./grouping";
import { serviceClient } from "./supabase/server";
import type { Database } from "./supabase/database.types";
import { fail, type ActionResult, type EventState } from "./types";

// Helpers shared by the server actions.

export type AttendeeRow = Database["public"]["Tables"]["attendees"]["Row"];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Look an attendee up by the secret device token the phone sends (R5/D17).
// Anything that isn't a well-formed uuid is simply "unknown".
export async function findAttendee(token: unknown): Promise<AttendeeRow | null> {
  if (typeof token !== "string" || !UUID.test(token)) return null;
  const { data, error } = await serviceClient().from("attendees").select("*").eq("device_token", token).maybeSingle();
  if (error) throw error;
  return data;
}

// Look a contact card up by its public card id (the QR code). Selects only the
// fields a card shows: never the device token, email or row id.
export async function findCard(cardId: unknown) {
  if (typeof cardId !== "string" || !UUID.test(cardId)) return null;
  const { data, error } = await serviceClient()
    .from("attendees")
    .select("name, role, organization, startup_id, intro, instagram, linkedin")
    .eq("card_id", cardId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

// The extra fields the card's conversation questions are built from. Server
// code only: the card page receives the finished questions, never these fields.
export async function findCardQuestionFields(cardId: unknown) {
  if (typeof cardId !== "string" || !UUID.test(cardId)) return null;
  const { data, error } = await serviceClient()
    .from("attendees")
    .select("id, role, organization, startup_id, intro, sectors, looking_for, card_id")
    .eq("card_id", cardId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getEventState(): Promise<EventState> {
  const { data, error } = await serviceClient().from("event_state").select("*").eq("id", 1).single();
  if (error) throw error;
  return data;
}

// PostgREST caps each response at 1000 rows (config.toml `max_rows`, and the
// same default on Supabase cloud), so read large tables page by page.
export async function selectAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const size = 1000;
  const rows: T[] = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await page(from, from + size - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < size) return rows;
  }
}

// Put an attendee without a group into one, if groups have been formed
// (late registrants, R7/D19). Returns the group index, or null before formation.
export async function ensureGroup(attendee: Pick<AttendeeRow, "id" | "sectors" | "group_index">): Promise<number | null> {
  if (attendee.group_index !== null) return attendee.group_index;
  const db = serviceClient();
  const placed = await selectAll((from, to) =>
    db.from("attendees").select("group_index, sectors").not("group_index", "is", null).order("id").range(from, to),
  );
  if (placed.length === 0) return null;
  const k = Math.max(groupCount(placed.length), ...placed.map((p) => p.group_index! + 1));
  const index = placeLateMember(
    { id: attendee.id, sectors: attendee.sectors },
    placed.map((p) => ({ groupIndex: p.group_index!, sectors: p.sectors })),
    k,
  );
  const { error } = await db.from("attendees").update({ group_index: index }).eq("id", attendee.id).is("group_index", null);
  if (error) throw error;
  return index;
}

// Wrap an action body so unexpected errors become a retryable SERVER_ERROR
// result instead of an exception (the client shows "please try again").
export async function guarded<T>(body: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await body();
  } catch (error) {
    console.error(error);
    return fail("SERVER_ERROR");
  }
}
