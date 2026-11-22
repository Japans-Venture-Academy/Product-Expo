import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/database.types";
import type { EventState } from "@/lib/types";

// Helpers for the *.db.test.ts files (local Supabase stack only).

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;

if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(url ?? "")) {
  // These tests wipe data; refuse to point them at anything but the local stack.
  throw new Error(`db tests only run against the local Supabase, got ${url}`);
}

const options = { auth: { persistSession: false, autoRefreshToken: false } };

// What the server holds (bypasses RLS).
export const admin = createClient<Database>(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, options);

// What a phone (or an attacker reading the page source) holds.
export const anon = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, options);

export async function resetDb(): Promise<void> {
  const { error } = await admin.rpc("reset_event");
  if (error) throw error;
}

export async function setState(patch: Partial<EventState>): Promise<void> {
  const { error } = await admin.from("event_state").update(patch).eq("id", 1);
  if (error) throw error;
}

export async function insertAttendee(
  fields: Partial<Database["public"]["Tables"]["attendees"]["Insert"]> = {},
): Promise<{ id: string; device_token: string }> {
  const { data, error } = await admin
    .from("attendees")
    .insert({ name: "Test Person", role: "student", sectors: ["AI"], ...fields })
    .select("id, device_token")
    .single();
  if (error) throw error;
  return data;
}
