import "server-only";

import { SCREENING_ANSWERS } from "@/content/answers.server";

import { screeningResult, type ScreeningResult } from "./screening";
import { serviceClient } from "./supabase/server";
import type { EventState } from "./types";

// My Deal Screening result (approved 2026-12-11), shared by the invest and
// attendee actions. Null while Deal Screening is open: answers can still
// change, so nothing about them leaves the server yet. Also null for someone
// who answered nothing. Once it is closed only the count and the bonus are
// sent, never which answers were right.
// A founder's own startup is not on their card (2026-12-14): out of 8, not 10.
export async function myScreening(
  me: { id: string; startup_id: string | null },
  state: Pick<EventState, "guessing_open">,
): Promise<ScreeningResult | null> {
  if (state.guessing_open) return null;
  const { data, error } = await serviceClient()
    .from("guesses")
    .select("startup_id, option_index")
    .eq("attendee_id", me.id);
  if (error) throw error;
  if (data.length === 0) return null;
  return screeningResult(
    Object.fromEntries(data.map((g) => [g.startup_id, g.option_index])),
    SCREENING_ANSWERS,
    me.startup_id,
  );
}
