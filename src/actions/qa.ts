"use server";

import { findAttendee, getEventState, guarded } from "@/lib/attendee.server";
import { serviceClient } from "@/lib/supabase/server";
import { fail, ok, type ActionResult } from "@/lib/types";

// Ask a question to the startup currently pitching. Only while Q&A is open;
// the question is tagged with current_pitch by the server, not the phone.
export async function askQuestion(token: string, body: string): Promise<ActionResult> {
  return guarded(async () => {
    const me = await findAttendee(token);
    if (!me) return fail("UNKNOWN_ATTENDEE");
    const text = typeof body === "string" ? body.trim() : "";
    if (text.length < 1 || text.length > 280) return fail("INVALID_INPUT", { body: "Write 1–280 characters" });

    const state = await getEventState();
    if (!state.qa_open || !state.current_pitch) return fail("QA_CLOSED");

    const db = serviceClient();
    // A double tap (or a retry after a slow network) sends the same question
    // twice: keep one, so the founders' list and the "Asked" counts stay honest.
    const { data: last, error: lastError } = await db
      .from("questions")
      .select("startup_id, body")
      .eq("attendee_id", me.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (lastError) throw lastError;
    if (last && last.startup_id === state.current_pitch && last.body === text) return ok(null);

    const { error } = await db
      .from("questions")
      .insert({ attendee_id: me.id, startup_id: state.current_pitch, body: text });
    if (error) throw error;
    return ok(null);
  });
}
