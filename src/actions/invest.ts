"use server";

import { STARTUPS } from "@/content/startups";
import { findAttendee, getEventState, guarded } from "@/lib/attendee.server";
import { BUDGET } from "@/lib/constants";
import { personalBudget, type RoundResult } from "@/lib/recall";
import { myRecallResults } from "@/lib/recall.server";
import { rankStartups } from "@/lib/scoring";
import { serviceClient } from "@/lib/supabase/server";
import { fail, ok, type ActionResult, type ErrorCode } from "@/lib/types";

export type MyInvestments = {
  allocations: Record<string, number>;
  ownStartupId: string | null;
  // Personal budget (F3) = baseBudget + the recall bonus of every closed round.
  budget: number;
  baseBudget: number;
  bonuses: RoundResult[];
};

export async function getMyInvestments(token: string): Promise<ActionResult<MyInvestments>> {
  return guarded(async () => {
    const me = await findAttendee(token);
    if (!me) return fail("UNKNOWN_ATTENDEE");
    const state = await getEventState();
    const [{ data, error }, { results }] = await Promise.all([
      serviceClient().from("investments").select("startup_id, amount").eq("attendee_id", me.id),
      myRecallResults(me.id, state.recall_closed),
    ]);
    if (error) throw error;
    return ok({
      allocations: Object.fromEntries(data.map((i) => [i.startup_id, i.amount])),
      ownStartupId: me.startup_id,
      budget: personalBudget(results),
      baseBudget: BUDGET,
      bonuses: results,
    });
  });
}

// Errors raised by replace_investments() → result codes.
const SQL_ERRORS: Record<string, ErrorCode> = {
  UNKNOWN_ATTENDEE: "UNKNOWN_ATTENDEE",
  INVESTING_CLOSED: "INVESTING_CLOSED",
  OVER_BUDGET: "OVER_BUDGET",
  STARTUP_NOT_ALLOWED: "SELF_INVEST",
  INVALID_ALLOCATIONS: "INVALID_INPUT",
  NEGATIVE_AMOUNT: "INVALID_INPUT",
  DUPLICATE_STARTUP: "INVALID_INPUT",
};

// Replace all of my allocations. The checks here give friendly errors early;
// replace_investments() repeats the important ones inside one locked
// transaction, so racing tabs or a racing "close investing" stay correct (R1).
export async function submitInvestments(token: string, allocations: Record<string, number>): Promise<ActionResult> {
  return guarded(async () => {
    const me = await findAttendee(token);
    if (!me) return fail("UNKNOWN_ATTENDEE");

    if (typeof allocations !== "object" || allocations === null) return fail("INVALID_INPUT");
    const entries = Object.entries(allocations);
    for (const [startupId, amount] of entries) {
      if (!STARTUPS.some((s) => s.id === startupId) || !Number.isSafeInteger(amount) || amount < 0) {
        return fail("INVALID_INPUT");
      }
    }
    const nonZero = entries.filter(([, amount]) => amount > 0);
    if (nonZero.some(([startupId]) => startupId === me.startup_id)) return fail("SELF_INVEST");

    const state = await getEventState();
    if (!state.investing_open) return fail("INVESTING_CLOSED");

    // The personal budget is computed here on the server, never sent by the
    // phone. Rounds can't close while investing is open, so it can't change
    // between this read and the SQL call.
    const budget = personalBudget((await myRecallResults(me.id, state.recall_closed)).results);
    if (nonZero.reduce((sum, [, amount]) => sum + amount, 0) > budget) return fail("OVER_BUDGET");

    const { error } = await serviceClient().rpc("replace_investments", {
      p_attendee: me.id,
      p_allocations: nonZero.map(([startup_id, amount]) => ({ startup_id, amount })),
      p_allowed: STARTUPS.map((s) => s.id).filter((id) => id !== me.startup_id),
      p_budget: budget,
    });
    if (error) {
      const code = SQL_ERRORS[error.message];
      if (code) return fail(code);
      throw error;
    }
    return ok(null);
  });
}

export type InvestingResults =
  | { revealed: false }
  | { revealed: true; ranking: { startupId: string; name: string; total: number; investorCount: number }[] };

// Full ranking and the Audience Award, only after the admin reveals them.
export async function getInvestingResults(): Promise<ActionResult<InvestingResults>> {
  return guarded<InvestingResults>(async () => {
    const state = await getEventState();
    if (!state.investing_revealed) return ok({ revealed: false });
    const { data, error } = await serviceClient().from("investment_totals").select("*");
    if (error) throw error;
    const totals = data.map((t) => ({ startupId: t.startup_id!, total: t.total ?? 0, investorCount: t.investor_count ?? 0 }));
    const ranking = rankStartups(
      STARTUPS.map((s) => s.id),
      totals,
    ).map((t) => ({ ...t, name: STARTUPS.find((s) => s.id === t.startupId)!.name }));
    return ok({ revealed: true, ranking });
  });
}
